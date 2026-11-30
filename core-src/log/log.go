package log

// Evidence tag: inferred. The original core's log package is built on
// github.com/phuslu/log v1.0.87 and publishes phuslu's FormatterArgs through a
// generic observable (binary-confirmed by Observable[log.FormatterArgs] symbols).
// The exact formatting and the internals of the original chWriter are not
// recoverable from the binary; behavior here mirrors the open-source v1.18.0 API.

import (
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"github.com/Dreamacro/clash/common/observable"

	plog "github.com/phuslu/log"
)

// Event is the record delivered to subscribers (GET /logs).
type Event = plog.FormatterArgs

var (
	logCh  = make(chan Event)
	source = observable.NewObservable[Event](logCh)
	level  = INFO
	logger = &plog.Logger{
		Level:      plog.DebugLevel,
		TimeFormat: time.RFC3339Nano,
		Writer: &plog.ConsoleWriter{
			Formatter: PrettyPrint,
			Writer:    os.Stdout,
		},
	}
)

// EventLevel maps a phuslu level string to a LogLevel.
func EventLevel(e Event) LogLevel {
	switch e.Level {
	case "debug", "trace":
		return DEBUG
	case "info":
		return INFO
	case "warn":
		return WARNING
	case "error", "fatal", "panic":
		return ERROR
	}
	return INFO
}

// EventType returns the API type string ("info", "warning", ...).
func EventType(e Event) string {
	return EventLevel(e).String()
}

// PrettyPrint is the console formatter. It also publishes every record to
// subscribers, regardless of the configured print level (as v1.18.0 did).
func PrettyPrint(w io.Writer, args *plog.FormatterArgs) (int, error) {
	// phuslu may reuse its buffers; clone before handing the record on.
	ev := Event{
		Time:    strings.Clone(args.Time),
		Level:   strings.Clone(args.Level),
		Message: strings.Clone(args.Message),
	}
	logCh <- ev

	lvl := EventLevel(ev)
	if lvl < level {
		return 0, nil
	}
	return fmt.Fprintf(w, "time=%q level=%s msg=%q\n", ev.Time, lvl.String(), ev.Message)
}

func Infoln(format string, v ...any) {
	logger.Info().Msg(fmt.Sprintf(format, v...))
}

func Warnln(format string, v ...any) {
	logger.Warn().Msg(fmt.Sprintf(format, v...))
}

func Errorln(format string, v ...any) {
	logger.Error().Msg(fmt.Sprintf(format, v...))
}

func Debugln(format string, v ...any) {
	logger.Debug().Msg(fmt.Sprintf(format, v...))
}

// Fatalln always prints (independent of the configured level) and exits 1,
// like logrus Fatalf did in v1.18.0.
func Fatalln(format string, v ...any) {
	fmt.Fprintf(os.Stdout, "time=%q level=fatal msg=%q\n", time.Now().Format(time.RFC3339Nano), fmt.Sprintf(format, v...))
	os.Exit(1)
}

func Subscribe() observable.Subscription[Event] {
	sub, _ := source.Subscribe()
	return sub
}

func UnSubscribe(sub observable.Subscription[Event]) {
	source.UnSubscribe(sub)
}

func Level() LogLevel {
	return level
}

func SetLevel(newLevel LogLevel) {
	level = newLevel
}
