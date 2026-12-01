package relay

// Evidence tag: inferred. Names (Relay, Copy, UnwrapConn, TrackerReader, TrackerWriter) are
// binary-confirmed in the original core; bodies are reconstructed from v1.18.0's common/net.Relay.

import (
	"io"
	"net"
	"time"

	N "github.com/Dreamacro/clash/common/net"
)

type unwrapper interface {
	Unwrap() net.Conn
}

// UnwrapConn strips wrappers (such as BufferedConn) and returns the innermost net.Conn.
func UnwrapConn(conn net.Conn) net.Conn {
	for {
		u, ok := conn.(unwrapper)
		if !ok {
			return conn
		}
		inner := u.Unwrap()
		if inner == nil {
			return conn
		}
		conn = inner
	}
}

// Copy copies src to dst while hiding ReaderFrom/WriterTo fast paths.
// See also https://github.com/Dreamacro/clash/pull/1209
func Copy(dst io.Writer, src io.Reader) (int64, error) {
	return io.Copy(N.WriteOnlyWriter{Writer: dst}, N.ReadOnlyReader{Reader: src})
}

// Relay copies between left and right bidirectionally.
func Relay(leftConn, rightConn net.Conn) {
	ch := make(chan error)

	go func() {
		_, err := Copy(leftConn, rightConn)
		_ = leftConn.SetReadDeadline(time.Now())
		ch <- err
	}()

	_, _ = Copy(rightConn, leftConn)
	_ = rightConn.SetReadDeadline(time.Now())
	<-ch
}

// TrackerReader reports the number of bytes read to Count.
type TrackerReader struct {
	io.Reader
	Count func(n int64)
}

func (r *TrackerReader) Read(p []byte) (int, error) {
	n, err := r.Reader.Read(p)
	if n > 0 && r.Count != nil {
		r.Count(int64(n))
	}
	return n, err
}

// TrackerWriter reports the number of bytes written to Count.
type TrackerWriter struct {
	io.Writer
	Count func(n int64)
}

func (w *TrackerWriter) Write(p []byte) (int, error) {
	n, err := w.Writer.Write(p)
	if n > 0 && w.Count != nil {
		w.Count(int64(n))
	}
	return n, err
}
