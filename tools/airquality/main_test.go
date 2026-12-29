package main

import "testing"

func f(v float64) *float64 { return &v }

func TestDailyMeans(t *testing.T) {
	var times []string
	var vals []*float64

	// 2026-12-01: 24 hours of 10 -> mean 10
	for h := 0; h < 24; h++ {
		times = append(times, "2026-12-01T"+two(h)+":00")
		vals = append(vals, f(10))
	}
	// 2026-12-02: only 5 values (others null) -> dropped as incomplete
	for h := 0; h < 24; h++ {
		times = append(times, "2026-12-02T"+two(h)+":00")
		if h < 5 {
			vals = append(vals, f(50))
		} else {
			vals = append(vals, nil)
		}
	}
	// 2026-12-03 is "today" -> skipped
	times = append(times, "2026-12-03T00:00")
	vals = append(vals, f(99))

	days, err := dailyMeans(times, vals, "2026-12-03")
	if err != nil {
		t.Fatal(err)
	}
	if len(days) != 1 || days[0].Date != "2026-12-01" || days[0].Mean != 10 || days[0].Hours != 24 {
		t.Fatalf("unexpected result: %+v", days)
	}
}

func TestDailyMeansMismatch(t *testing.T) {
	if _, err := dailyMeans([]string{"2026-12-01T00:00"}, nil, "2026-12-02"); err == nil {
		t.Fatal("expected an error for mismatched lengths")
	}
}

func two(n int) string {
	if n < 10 {
		return "0" + string(rune('0'+n))
	}
	return string(rune('0'+n/10)) + string(rune('0'+n%10))
}

// Table-driven test: each case is one input and its expected output.
func TestDailyMeansEdges(t *testing.T) {
	hours := func(date string, n int, v float64) ([]string, []*float64) {
		var ts []string
		var vs []*float64
		for h := 0; h < n; h++ {
			ts = append(ts, date+"T"+two(h)+":00")
			vs = append(vs, f(v))
		}
		return ts, vs
	}
	cases := []struct {
		name  string
		n     int
		value float64
		want  int // number of days expected
		mean  float64
	}{
		{"17 hours is too few", 17, 5, 0, 0},
		{"18 hours is enough", 18, 5, 1, 5},
		{"rounds to one decimal", 24, 10.25, 1, 10.3},
	}
	for _, c := range cases {
		ts, vs := hours("2026-12-01", c.n, c.value)
		days, err := dailyMeans(ts, vs, "2026-12-10")
		if err != nil {
			t.Fatal(err)
		}
		if len(days) != c.want || (c.want == 1 && days[0].Mean != c.mean) {
			t.Errorf("%s: got %+v", c.name, days)
		}
	}
}

func TestDailyMeansSorted(t *testing.T) {
	var ts []string
	var vs []*float64
	for _, d := range []string{"2026-12-03", "2026-12-01", "2026-12-02"} {
		for h := 0; h < 24; h++ {
			ts = append(ts, d+"T"+two(h)+":00")
			vs = append(vs, f(1))
		}
	}
	days, _ := dailyMeans(ts, vs, "2026-12-10")
	if len(days) != 3 || days[0].Date != "2026-12-01" || days[2].Date != "2026-12-03" {
		t.Fatalf("not sorted: %+v", days)
	}
}
