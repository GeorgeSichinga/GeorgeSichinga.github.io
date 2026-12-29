// Command airquality fetches modelled hourly PM2.5 for Lilongwe from the
// Open-Meteo air quality API (CAMS global model), averages it into daily
// means and writes the result to data/air.json for the website chart.
//
// Run it from this folder (tools/airquality):
//
//	go run . -out ../../data/air.json
//
// If the API call fails, the existing data/air.json is left untouched and the
// program exits with an error, so the site keeps showing the last good data.
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"time"
)

const (
	latitude  = -13.9626 // Lilongwe
	longitude = 33.7741
	timezone  = "Africa/Blantyre" // Malawi time (UTC+2)
	apiURL    = "https://air-quality-api.open-meteo.com/v1/air-quality"

	// A day needs at least this many hourly values to count, so a day with
	// missing hours does not give a misleading average.
	minHoursPerDay = 18
)

// apiResponse is the part of the Open-Meteo reply we use.
// The struct tags tell encoding/json which JSON keys map to which fields.
type apiResponse struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Hourly    struct {
		Time []string   `json:"time"`  // "2026-12-01T13:00", local time
		PM25 []*float64 `json:"pm2_5"` // pointer, because values can be null
	} `json:"hourly"`
}

// Day is one daily mean in the output file.
type Day struct {
	Date  string  `json:"date"`  // YYYY-MM-DD
	Mean  float64 `json:"mean"`  // µg/m³, one decimal
	Hours int     `json:"hours"` // hourly values that went into the mean
}

// Output is the whole data/air.json file.
type Output struct {
	Location    string  `json:"location"`
	Latitude    float64 `json:"latitude"`
	Longitude   float64 `json:"longitude"`
	Unit        string  `json:"unit"`
	Source      string  `json:"source"`
	SourceURL   string  `json:"source_url"`
	Note        string  `json:"note"`
	GeneratedAt string  `json:"generated_at"`
	Days        []Day   `json:"days"`
}

func main() {
	out := flag.String("out", "data/air.json", "where to write the JSON file")
	days := flag.Int("days", 30, "number of complete past days to keep")
	flag.Parse()

	if err := run(*out, *days); err != nil {
		fmt.Fprintln(os.Stderr, "airquality:", err)
		os.Exit(1)
	}
}

func run(outPath string, keepDays int) error {
	loc, err := time.LoadLocation(timezone)
	if err != nil {
		// Some systems lack the time zone database; Malawi is always UTC+2.
		loc = time.FixedZone("CAT", 2*60*60)
	}
	today := time.Now().In(loc).Format("2006-01-02")

	resp, err := fetch(keepDays + 1)
	if err != nil {
		return err
	}

	daily, err := dailyMeans(resp.Hourly.Time, resp.Hourly.PM25, today)
	if err != nil {
		return err
	}
	if len(daily) > keepDays {
		daily = daily[len(daily)-keepDays:]
	}
	if len(daily) == 0 {
		return errors.New("no complete days in the API response")
	}

	result := Output{
		Location:    "Lilongwe, Malawi",
		Latitude:    resp.Latitude,
		Longitude:   resp.Longitude,
		Unit:        "µg/m³",
		Source:      "Open-Meteo Air Quality API, CAMS global model",
		SourceURL:   "https://open-meteo.com/en/docs/air-quality-api",
		Note:        "Modelled estimates, not ground sensor readings.",
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
		Days:        daily,
	}
	return writeJSON(outPath, result)
}

// fetch asks Open-Meteo for hourly PM2.5, retrying a few times because a
// brief network error or server hiccup should not skip a day's update.
func fetch(pastDays int) (*apiResponse, error) {
	waits := []time.Duration{5 * time.Second, 15 * time.Second}
	var err error
	for attempt := 0; ; attempt++ {
		var data *apiResponse
		var retry bool
		data, retry, err = fetchOnce(pastDays)
		if err == nil {
			return data, nil
		}
		if !retry || attempt >= len(waits) {
			return nil, err
		}
		fmt.Fprintf(os.Stderr, "airquality: %v; retrying in %s\n", err, waits[attempt])
		time.Sleep(waits[attempt])
	}
}

// fetchOnce makes one request. retry reports whether trying again might help
// (network errors and 5xx server errors), as opposed to a bad reply.
func fetchOnce(pastDays int) (data *apiResponse, retry bool, err error) {
	url := fmt.Sprintf("%s?latitude=%.4f&longitude=%.4f&hourly=pm2_5&past_days=%d&forecast_days=1&timezone=%s",
		apiURL, latitude, longitude, pastDays, timezone)

	client := &http.Client{Timeout: 30 * time.Second}
	res, err := client.Get(url)
	if err != nil {
		return nil, true, fmt.Errorf("request failed: %w", err)
	}
	defer res.Body.Close() // runs when fetch returns, whatever happens

	if res.StatusCode != http.StatusOK {
		return nil, res.StatusCode >= 500, fmt.Errorf("API returned %s", res.Status)
	}
	var d apiResponse
	if err := json.NewDecoder(res.Body).Decode(&d); err != nil {
		return nil, false, fmt.Errorf("could not read API reply: %w", err)
	}
	if len(d.Hourly.Time) != len(d.Hourly.PM25) {
		return nil, false, errors.New("API reply has mismatched time and pm2_5 lists")
	}
	return &d, false, nil
}

// dailyMeans groups hourly values by date and averages each day.
// Days on or after `today` are skipped because they are incomplete or forecast.
func dailyMeans(times []string, values []*float64, today string) ([]Day, error) {
	if len(times) != len(values) {
		return nil, errors.New("times and values have different lengths")
	}
	sums := map[string]float64{}
	counts := map[string]int{}
	for i, t := range times {
		if len(t) < 10 || values[i] == nil {
			continue // skip malformed times and missing (null) values
		}
		date := t[:10]
		if date >= today { // ISO dates compare correctly as strings
			continue
		}
		sums[date] += *values[i]
		counts[date]++
	}

	var days []Day
	for date, n := range counts {
		if n < minHoursPerDay {
			continue
		}
		mean := math.Round(sums[date]/float64(n)*10) / 10
		days = append(days, Day{Date: date, Mean: mean, Hours: n})
	}
	sort.Slice(days, func(i, j int) bool { return days[i].Date < days[j].Date })
	return days, nil
}

// writeJSON writes to a temporary file first and then renames it, so a crash
// half-way never leaves a broken data/air.json behind.
func writeJSON(path string, v any) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, append(b, '\n'), 0o644); err != nil {
		os.Remove(tmp)
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		os.Remove(tmp) // don't leave a stray temporary file behind
		return err
	}
	return nil
}
