package mockexam

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/Sobaze/Shippai-kizuki/backend/internal/testutil"
)

func fixture(t *testing.T) (form, submission) {
	t.Helper()
	f, err := loadForm()
	if err != nil {
		t.Fatal(err)
	}
	s := submission{ID: "test-exam", FormID: f.ID, Version: f.Version, Timed: true, StartedAt: 1800000000000, CompletedAt: 1800006300000, Reason: "timeout", Responses: []response{}}
	for _, section := range f.Sections {
		for _, q := range section.Questions {
			if section.ID == "text-grammar" {
				n, err := strconv.Atoi(strings.TrimPrefix(q.ID, "n2m1-"))
				blank := "【" + strconv.Itoa(n) + "】"
				if err != nil || q.Passage == nil || !strings.Contains(q.Prompt, blank) || !strings.Contains(q.Passage.Text, blank) {
					t.Fatalf("mismatched text-grammar blank: %s", q.ID)
				}
			}
			s.Responses = append(s.Responses, response{QuestionID: q.ID, SelectedAnswer: q.Answer, SpentMS: 84000})
		}
	}
	return f, s
}

func TestPaperStructureAndEvidence(t *testing.T) {
	f, s := fixture(t)
	counts := map[string]int{}
	for _, section := range f.Sections {
		counts[section.Area] += len(section.Questions)
		for _, q := range section.Questions {
			if q.Evidence != "" && (q.Passage == nil || !strings.Contains(q.Passage.Text, q.Evidence)) {
				t.Fatalf("ungrounded evidence: %s", q.ID)
			}
			if section.Area == "reading" && (q.Passage == nil || len([]rune(q.Passage.Text)) < 150) {
				t.Fatalf("missing/short passage: %s", q.ID)
			}
		}
	}
	if len(f.Sections) != 14 || counts["vocabulary"] != 32 || counts["grammar"] != 22 || counts["reading"] != 21 {
		t.Fatalf("wrong format: %v", counts)
	}
	r, err := grade(f, s)
	if err != nil || r.CorrectCount != 75 {
		t.Fatalf("grading: %v, %d", err, r.CorrectCount)
	}
	public := f.public()
	if public.Sections[0].Questions[0].Answer != "" || f.Sections[0].Questions[0].Answer == "" {
		t.Fatal("public form leaked answers or mutated authored form")
	}
}

func TestSubmissionValidationAndBlanks(t *testing.T) {
	f, s := fixture(t)
	s.Responses[0].SelectedAnswer = ""
	r, err := grade(f, s)
	if err != nil || r.CorrectCount != 74 {
		t.Fatalf("blank grading: %v", err)
	}
	for _, tc := range []struct {
		name   string
		change func(*submission)
	}{
		{"timing sum", func(s *submission) { s.Responses[0].SpentMS-- }},
		{"negative time", func(s *submission) { s.Responses[0].SpentMS = -1 }},
		{"after deadline", func(s *submission) { s.CompletedAt++ }},
		{"false timeout", func(s *submission) { s.Timed = false }},
		{"missing question", func(s *submission) { s.Responses = s.Responses[:74] }},
		{"duplicate question", func(s *submission) { s.Responses[0].QuestionID = s.Responses[1].QuestionID }},
		{"invalid choice", func(s *submission) { s.Responses[0].SelectedAnswer = "invalid" }},
		{"wrong version", func(s *submission) { s.Version = "2" }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, s := fixture(t)
			tc.change(&s)
			if _, err := grade(f, s); err == nil {
				t.Fatal("accepted invalid submission")
			}
		})
	}
}

func TestRoutesSaveHistoryAndImmutableResaves(t *testing.T) {
	db := testutil.Database(t)
	mux := http.NewServeMux()
	if err := RegisterRoutes(mux, db); err != nil {
		t.Fatal(err)
	}
	call := func(method, path string, value any) *httptest.ResponseRecorder {
		var body []byte
		if value != nil {
			var err error
			body, err = json.Marshal(value)
			if err != nil {
				t.Fatal(err)
			}
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(method, path, bytes.NewReader(body)))
		return w
	}
	public := call("GET", "/mock-exams/n2-1", nil)
	if public.Code != 200 || strings.Contains(public.Body.String(), `"answer"`) || strings.Contains(public.Body.String(), `"explanation"`) {
		t.Fatal("public paper leaked feedback")
	}
	_, s := fixture(t)
	first := call("POST", "/mock-exams/attempts", s)
	if first.Code != 201 {
		t.Fatalf("create: %d %s", first.Code, first.Body.String())
	}
	if got := call("POST", "/mock-exams/attempts", s); got.Code != 200 || got.Body.String() != first.Body.String() {
		t.Fatal("identical resave changed snapshot")
	}
	s.Responses[0].SelectedAnswer = ""
	if got := call("POST", "/mock-exams/attempts", s); got.Code != 409 {
		t.Fatalf("changed resave: %d", got.Code)
	}
	if got := call("GET", "/mock-exams/attempts/test-exam", nil); got.Code != 200 || got.Body.String() != first.Body.String() {
		t.Fatal("stored snapshot differs")
	}
	var history []struct {
		ID           string `json:"id"`
		CorrectCount int    `json:"correctCount"`
	}
	got := call("GET", "/mock-exams/attempts", nil)
	if err := json.Unmarshal(got.Body.Bytes(), &history); err != nil || len(history) != 1 || history[0].CorrectCount != 75 {
		t.Fatalf("history: %s", got.Body.String())
	}
	if got := call("GET", "/mock-exams/attempts/missing", nil); got.Code != 404 {
		t.Fatal("missing attempt should be 404")
	}
	var count int
	if err := db.QueryRow(`SELECT COUNT(*) FROM quiz_attempts`).Scan(&count); err != nil || count != 0 {
		t.Fatal("mock attempt affected short-practice history")
	}
}

func TestAllPapersAndPaperSpecificGrading(t *testing.T) {
	forms, err := loadForms()
	if err != nil {
		t.Fatal(err)
	}
	if len(forms) != 3 {
		t.Fatalf("got %d papers", len(forms))
	}
	allIDs, passages := map[string]bool{}, map[string]string{}
	mux := http.NewServeMux()
	if err := RegisterRoutes(mux, testutil.Database(t)); err != nil {
		t.Fatal(err)
	}
	for paperIndex, f := range forms {
		t.Run(f.ID, func(t *testing.T) {
			if f.ID != "n2-"+strconv.Itoa(paperIndex+1) {
				t.Fatal("unstable paper order")
			}
			s := submission{ID: "attempt-" + f.ID, FormID: f.ID, Version: f.Version, Timed: true, StartedAt: 1800000000000, CompletedAt: 1800006300000, Reason: "timeout"}
			for _, section := range f.Sections {
				for _, q := range section.Questions {
					if allIDs[q.ID] {
						t.Fatalf("question ID reused: %s", q.ID)
					}
					allIDs[q.ID] = true
					if q.Passage != nil {
						if owner, ok := passages[q.Passage.Text]; ok && owner != f.ID {
							t.Fatalf("passage reused in %s and %s", owner, f.ID)
						}
						passages[q.Passage.Text] = f.ID
					}
					if section.ID == "text-grammar" {
						blank := "【" + strings.TrimPrefix(q.ID, "n2m"+strconv.Itoa(paperIndex+1)+"-") + "】"
						if q.Passage == nil || !strings.Contains(q.Prompt, blank) || !strings.Contains(q.Passage.Text, blank) {
							t.Fatal("wrong grammar blank: " + q.ID)
						}
					}
					s.Responses = append(s.Responses, response{q.ID, q.Answer, 84000})
				}
			}
			body, err := json.Marshal(s)
			if err != nil {
				t.Fatal(err)
			}
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, httptest.NewRequest("POST", "/mock-exams/attempts", bytes.NewReader(body)))
			var saved result
			if err := json.Unmarshal(w.Body.Bytes(), &saved); err != nil || w.Code != 201 || saved.CorrectCount != 75 || saved.Form.ID != f.ID {
				t.Fatalf("save %s: %d %s", f.ID, w.Code, w.Body.String())
			}
			w = httptest.NewRecorder()
			mux.ServeHTTP(w, httptest.NewRequest("GET", "/mock-exams/"+f.ID, nil))
			if w.Code != 200 || strings.Contains(w.Body.String(), `"answer"`) || strings.Contains(w.Body.String(), `"evidence"`) {
				t.Fatal("public paper leaked feedback")
			}
			var public form
			if err := json.Unmarshal(w.Body.Bytes(), &public); err != nil {
				t.Fatal(err)
			}
			hasUnderline := false
			for i, section := range f.Sections {
				for j, q := range section.Questions {
					if public.Sections[i].Questions[j].Underline != q.Underline || saved.Form.Sections[i].Questions[j].Underline != q.Underline {
						t.Fatalf("underline changed in public paper or saved snapshot: %s", q.ID)
					}
					hasUnderline = hasUnderline || q.Underline != ""
				}
			}
			if !hasUnderline {
				t.Fatal("paper has no passage-reference questions")
			}
			other := forms[(paperIndex+1)%len(forms)]
			if _, err := grade(other, s); err == nil {
				t.Fatal("graded responses against a different paper")
			}
			crossPaper := s
			crossPaper.FormID = other.ID
			crossPaper.Version = other.Version
			if _, err := grade(other, crossPaper); err == nil {
				t.Fatal("accepted another paper's question IDs under the selected form ID")
			}
		})
	}
	if len(allIDs) != 225 || len(passages) != 36 {
		t.Fatalf("unexpected questions/passages: %d/%d", len(allIDs), len(passages))
	}
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("GET", "/mock-exams", nil))
	var listed []struct {
		ID            string `json:"id"`
		QuestionCount int    `json:"questionCount"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &listed); err != nil || len(listed) != 3 || listed[2].ID != "n2-3" || listed[2].QuestionCount != 75 {
		t.Fatalf("paper list: %s", w.Body.String())
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("GET", "/mock-exams/attempts", nil))
	var history []struct {
		FormID string `json:"formId"`
		Title  string `json:"title"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &history); err != nil || len(history) != 3 {
		t.Fatalf("history: %s", w.Body.String())
	}
	for _, h := range history {
		if h.FormID == "" || h.Title == "" {
			t.Fatal("history lacks paper identity")
		}
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("GET", "/mock-exams/n2-missing", nil))
	if w.Code != 404 {
		t.Fatal("unknown paper should be 404")
	}
}
