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
