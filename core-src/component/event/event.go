package event

// Evidence tag: inferred. The original package exposes Subscribe/UnSubscribe and an
// initFn over Observable[map[string]interface{}] (binary-confirmed). Its publishers are
// not recovered; Publish below is an added entry point for the packages still to be rebuilt.

import (
	"sync"

	"github.com/Dreamacro/clash/common/observable"
)

var (
	once    sync.Once
	eventCh chan map[string]any
	source  *observable.Observable[map[string]any]
)

func initFn() {
	once.Do(func() {
		eventCh = make(chan map[string]any)
		source = observable.NewObservable[map[string]any](eventCh)
	})
}

func init() {
	initFn()
}

func Subscribe() observable.Subscription[map[string]any] {
	initFn()
	sub, _ := source.Subscribe()
	return sub
}

func UnSubscribe(sub observable.Subscription[map[string]any]) {
	initFn()
	source.UnSubscribe(sub)
}

// Publish delivers an event to all subscribers.
func Publish(ev map[string]any) {
	initFn()
	eventCh <- ev
}
