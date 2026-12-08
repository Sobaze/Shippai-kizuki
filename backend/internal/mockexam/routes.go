package mockexam

import (
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"regexp"
)

var attemptID = regexp.MustCompile(`^[a-zA-Z0-9-]{1,80}$`)

// RegisterRoutes registers the paper and its independent result history.
func RegisterRoutes(mux *http.ServeMux, db *sql.DB) error {
	forms, err := loadForms()
	if err != nil {
		return err
	}
	byID := map[string]form{}
	type paperSummary struct {
		ID            string `json:"id"`
		Title         string `json:"title"`
		QuestionCount int    `json:"questionCount"`
		LimitSeconds  int    `json:"limitSeconds"`
	}
	papers := []paperSummary{}
	for _, f := range forms {
		byID[f.ID] = f
		count := 0
		for _, section := range f.Sections {
			count += len(section.Questions)
		}
		papers = append(papers, paperSummary{f.ID, f.Title, count, f.LimitSeconds})
	}
	mux.HandleFunc("GET /mock-exams", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, 200, papers) })
	mux.HandleFunc("GET /mock-exams/{formID}", func(w http.ResponseWriter, r *http.Request) {
		f, ok := byID[r.PathValue("formID")]
		if !ok {
			http.Error(w, "Mock paper not found.", 404)
			return
		}
		writeJSON(w, 200, f.public())
	})
	mux.HandleFunc("GET /mock-exams/attempts", func(w http.ResponseWriter, r *http.Request) {
		rows, err := db.QueryContext(r.Context(), `SELECT result_json FROM mock_exam_attempts ORDER BY completed_at_ms DESC, id DESC LIMIT 20`)
		if err != nil {
			serverError(w, err)
			return
		}
		defer rows.Close()
		type summary struct {
			ID           string `json:"id"`
			CompletedAt  int64  `json:"completedAt"`
			Timed        bool   `json:"timed"`
			CorrectCount int    `json:"correctCount"`
			ElapsedMS    int64  `json:"elapsedMs"`
			FormID       string `json:"formId"`
			Title        string `json:"title"`
		}
		items := []summary{}
		for rows.Next() {
			var data string
			var result result
			if err := rows.Scan(&data); err != nil {
				serverError(w, err)
				return
			}
			if err := json.Unmarshal([]byte(data), &result); err != nil {
				serverError(w, err)
				return
			}
			s := result.Submission
			items = append(items, summary{s.ID, s.CompletedAt, s.Timed, result.CorrectCount, s.CompletedAt - s.StartedAt, s.FormID, result.Form.Title})
		}
		if err := rows.Err(); err != nil {
			serverError(w, err)
			return
		}
		writeJSON(w, 200, items)
	})
	mux.HandleFunc("GET /mock-exams/attempts/{id}", func(w http.ResponseWriter, r *http.Request) {
		if !attemptID.MatchString(r.PathValue("id")) {
			http.Error(w, "Invalid attempt ID.", 400)
			return
		}
		var data string
		err := db.QueryRowContext(r.Context(), `SELECT result_json FROM mock_exam_attempts WHERE id = ?`, r.PathValue("id")).Scan(&data)
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "Mock exam not found.", 404)
			return
		}
		if err != nil {
			serverError(w, err)
			return
		}
		writeJSON(w, 200, json.RawMessage(data))
	})
	mux.HandleFunc("POST /mock-exams/attempts", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 256*1024)
		d := json.NewDecoder(r.Body)
		d.DisallowUnknownFields()
		var s submission
		if err := d.Decode(&s); err != nil {
			http.Error(w, "Provide a mock exam submission as JSON.", 400)
			return
		}
		var extra any
		if err := d.Decode(&extra); err != io.EOF {
			http.Error(w, "Provide one JSON object.", 400)
			return
		}
		if !attemptID.MatchString(s.ID) {
			http.Error(w, "Invalid attempt ID.", 400)
			return
		}
		raw, err := json.Marshal(s)
		if err != nil {
			serverError(w, err)
			return
		}
		// Compare the original request on resaves; return the stored snapshot even
		// if the authored paper has since changed.
		var savedInput, savedResult string
		err = db.QueryRowContext(r.Context(), `SELECT submission_json, result_json FROM mock_exam_attempts WHERE id = ?`, s.ID).Scan(&savedInput, &savedResult)
		if err == nil {
			if savedInput != string(raw) {
				http.Error(w, "Attempt ID already has different contents.", 409)
				return
			}
			writeJSON(w, 200, json.RawMessage(savedResult))
			return
		}
		if !errors.Is(err, sql.ErrNoRows) {
			serverError(w, err)
			return
		}
		f, ok := byID[s.FormID]
		if !ok {
			http.Error(w, "Unknown mock paper.", 400)
			return
		}
		graded, err := grade(f, s)
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		data, err := json.Marshal(graded)
		if err != nil {
			serverError(w, err)
			return
		}
		inserted, err := db.ExecContext(r.Context(), `INSERT OR IGNORE INTO mock_exam_attempts (id, completed_at_ms, submission_json, result_json) VALUES (?, ?, ?, ?)`, s.ID, s.CompletedAt, string(raw), string(data))
		if err != nil {
			serverError(w, err)
			return
		}
		count, err := inserted.RowsAffected()
		if err != nil {
			serverError(w, err)
			return
		}
		if count == 0 {
			if err := db.QueryRowContext(r.Context(), `SELECT submission_json, result_json FROM mock_exam_attempts WHERE id = ?`, s.ID).Scan(&savedInput, &savedResult); err != nil {
				serverError(w, err)
				return
			}
			if savedInput != string(raw) {
				http.Error(w, "Attempt ID already has different contents.", 409)
				return
			}
			writeJSON(w, 200, json.RawMessage(savedResult))
			return
		}
		writeJSON(w, 201, graded)
	})
	return nil
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write mock exam: %v", err)
	}
}

func serverError(w http.ResponseWriter, err error) {
	log.Printf("mock exam: %v", err)
	http.Error(w, "Could not access mock exam history. Please retry.", 500)
}
