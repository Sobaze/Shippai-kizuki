// Package mockexam provides original written N2 papers and immutable timed results.
package mockexam

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"strings"
)

//go:embed n2-1.json
var examData []byte

//go:embed n2-2.json
var examData2 []byte

//go:embed n2-3.json
var examData3 []byte

type passage struct {
	Title string `json:"title"`
	Text  string `json:"text"`
}

type question struct {
	ID          string   `json:"id"`
	Prompt      string   `json:"prompt"`
	Choices     []string `json:"choices"`
	Passage     *passage `json:"passage,omitempty"`
	PassageID   string   `json:"passageId,omitempty"`
	Underline   string   `json:"underline,omitempty"`
	Answer      string   `json:"answer,omitempty"`
	Explanation string   `json:"explanation,omitempty"`
	Evidence    string   `json:"evidence,omitempty"`
}

type section struct {
	ID            string     `json:"id"`
	Title         string     `json:"title"`
	Area          string     `json:"area"`
	Instructions  string     `json:"instructions"`
	BudgetSeconds int        `json:"budgetSeconds"`
	Questions     []question `json:"questions"`
}

type form struct {
	ID           string             `json:"id"`
	Version      string             `json:"version"`
	Title        string             `json:"title"`
	LimitSeconds int                `json:"limitSeconds"`
	Sections     []section          `json:"sections"`
	Passages     map[string]passage `json:"passages,omitempty"`
}

func loadForm() (form, error) {
	return loadFormData(examData)
}

func loadForms() ([]form, error) {
	forms := []form{}
	ids := map[string]bool{}
	for _, data := range [][]byte{examData, examData2, examData3} {
		f, err := loadFormData(data)
		if err != nil {
			return nil, err
		}
		if ids[f.ID] {
			return nil, fmt.Errorf("duplicate mock paper: %s", f.ID)
		}
		ids[f.ID] = true
		forms = append(forms, f)
	}
	return forms, nil
}

func loadFormData(data []byte) (form, error) {
	var f form
	if err := json.Unmarshal(data, &f); err != nil {
		return f, err
	}
	for i := range f.Sections {
		for j := range f.Sections[i].Questions {
			q := &f.Sections[i].Questions[j]
			if q.PassageID != "" {
				p, ok := f.Passages[q.PassageID]
				if !ok || p.Text == "" {
					return f, fmt.Errorf("missing passage: %s", q.ID)
				}
				q.Passage = &p
			}
		}
	}
	f.Passages = nil
	ids := map[string]bool{}
	sectionIDs := map[string]bool{}
	expected := map[string]struct {
		area  string
		count int
	}{
		"kanji": {"vocabulary", 5}, "orthography": {"vocabulary", 5}, "formation": {"vocabulary", 5},
		"context": {"vocabulary", 7}, "paraphrase": {"vocabulary", 5}, "usage": {"vocabulary", 5},
		"grammar-form": {"grammar", 12}, "composition": {"grammar", 5}, "text-grammar": {"grammar", 5},
		"short": {"reading", 5}, "mid": {"reading", 9}, "integrated": {"reading", 2},
		"thematic": {"reading", 3}, "retrieval": {"reading", 2},
	}
	budget, count := 0, 0
	for _, s := range f.Sections {
		shape, ok := expected[s.ID]
		if !ok || sectionIDs[s.ID] || s.Area != shape.area || s.Title == "" || s.BudgetSeconds <= 0 || len(s.Questions) != shape.count {
			return f, fmt.Errorf("invalid mock section %q", s.ID)
		}
		sectionIDs[s.ID] = true
		budget += s.BudgetSeconds
		for _, q := range s.Questions {
			if q.ID == "" || ids[q.ID] || q.Prompt == "" || q.Explanation == "" || len(q.Choices) != 4 {
				return f, fmt.Errorf("invalid mock question %q", q.ID)
			}
			ids[q.ID] = true
			choices, matches := map[string]bool{}, 0
			for _, c := range q.Choices {
				if c == "" || choices[c] {
					return f, fmt.Errorf("duplicate/empty choice: %s", q.ID)
				}
				choices[c] = true
				if c == q.Answer {
					matches++
				}
			}
			if matches != 1 {
				return f, fmt.Errorf("invalid answer: %s", q.ID)
			}
			if s.Area == "reading" && (q.Passage == nil || q.Evidence == "" || !strings.Contains(q.Passage.Text, q.Evidence)) {
				return f, fmt.Errorf("missing reading passage/evidence: %s", q.ID)
			}
			if q.Underline != "" && (s.Area != "reading" || q.Passage == nil ||
				strings.TrimSpace(q.Underline) == "" || strings.Count(q.Passage.Text, q.Underline) != 1) {
				return f, fmt.Errorf("reading underline must match one passage excerpt: %s", q.ID)
			}
			if s.Area == "reading" && strings.Contains(q.Prompt, "下線部") && q.Underline == "" {
				return f, fmt.Errorf("reading question refers to a missing underline: %s", q.ID)
			}
			count++
		}
	}
	if f.ID == "" || f.Title == "" || f.Version == "" || len(sectionIDs) != len(expected) || f.LimitSeconds != 6300 || count != 75 || budget != f.LimitSeconds {
		return f, fmt.Errorf("invalid mock paper structure")
	}
	return f, nil
}

func (f form) public() form {
	f.Sections = append([]section(nil), f.Sections...)
	for i := range f.Sections {
		f.Sections[i].Questions = append([]question(nil), f.Sections[i].Questions...)
		for j := range f.Sections[i].Questions {
			q := &f.Sections[i].Questions[j]
			q.Answer, q.Explanation, q.Evidence = "", "", ""
		}
	}
	return f
}

type response struct {
	QuestionID     string `json:"questionId"`
	SelectedAnswer string `json:"selectedAnswer"`
	SpentMS        int64  `json:"spentMs"`
}

type submission struct {
	ID          string     `json:"id"`
	FormID      string     `json:"formId"`
	Version     string     `json:"version"`
	Timed       bool       `json:"timed"`
	StartedAt   int64      `json:"startedAt"`
	CompletedAt int64      `json:"completedAt"`
	Reason      string     `json:"reason"`
	Responses   []response `json:"responses"`
}

type result struct {
	Submission   submission `json:"submission"`
	Form         form       `json:"form"`
	CorrectCount int        `json:"correctCount"`
}

func grade(f form, s submission) (result, error) {
	r := result{Submission: s, Form: f}
	elapsed := s.CompletedAt - s.StartedAt
	if s.FormID != f.ID || s.Version != f.Version || s.StartedAt <= 0 || s.CompletedAt < s.StartedAt || elapsed < 0 || elapsed > 7*24*60*60*1000 || (s.Reason != "submitted" && s.Reason != "timeout") {
		return r, fmt.Errorf("invalid paper, timestamps, or completion reason")
	}
	if s.Timed && elapsed > int64(f.LimitSeconds)*1000 {
		return r, fmt.Errorf("timed paper exceeds its limit")
	}
	if s.Reason == "timeout" && (!s.Timed || elapsed != int64(f.LimitSeconds)*1000) {
		return r, fmt.Errorf("invalid timeout")
	}
	i, spent := 0, int64(0)
	for _, section := range f.Sections {
		for _, q := range section.Questions {
			if i >= len(s.Responses) {
				return r, fmt.Errorf("include every question, including unanswered questions")
			}
			a := s.Responses[i]
			if a.QuestionID != q.ID || a.SpentMS < 0 || a.SpentMS > elapsed {
				return r, fmt.Errorf("invalid question order or time")
			}
			valid := a.SelectedAnswer == ""
			for _, c := range q.Choices {
				if c == a.SelectedAnswer {
					valid = true
				}
			}
			if !valid {
				return r, fmt.Errorf("answer is not a choice")
			}
			if a.SelectedAnswer == q.Answer {
				r.CorrectCount++
			}
			spent += a.SpentMS
			i++
		}
	}
	if i != len(s.Responses) || spent != elapsed {
		return r, fmt.Errorf("question times must sum to total elapsed time")
	}
	return r, nil
}
