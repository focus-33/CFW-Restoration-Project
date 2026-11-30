# Clash Core — Premium gap report (generated from binary pclntab vs open-source v1.18.0)

Evidence tag for everything below: `binary-confirmed` (names exist in the original core). Behavior is NOT recovered.

## Base
Dependency versions in the binary equal v1.18.0 for 25 of the 26 shared modules (only `golang.org/x/exp` differs);
v1.17.0 differs in 9. Hence `core-src/` = open-source v1.18.0 (tests removed). It is a BASE, not the original core.

## Packages present in the binary but absent from v1.18.0 (must be re-implemented)

| package | named non-generic funcs |
|---|---|
| `common/compatible` | 0 |
| `component/cleanup` | 1 |
| `component/ebpf/redirect` | 3 |
| `component/event` | 2 |
| `component/profile/tracing` | 11 |
| `component/relay` | 5 |
| `component/sniff` | 20 |
| `component/sniff/internal/qtls` | 7 |
| `component/trieset` | 4 |
| `listener/stack` | 1 |
| `listener/stack/gvisor` | 20 |
| `listener/stack/system` | 23 |
| `listener/stack/system/tcpip` | 31 |
| `listener/tun` | 21 |
| `script` | 1 |
| `script/expr` | 6 |
| `script/starlark` | 32 |

### Function names per package (spec for re-implementation)

#### `common/compatible`
(none named)

#### `component/cleanup`
`Cleanup`

#### `component/ebpf/redirect`
`(*TCFilter).Close`, `(*TCFilter).SetFilter`, `New`

#### `component/event`
`Subscribe`, `UnSubscribe`

#### `component/profile/tracing`
`(*NoopSpan).Finish`, `(*NoopSpan).LogField`, `(*NoopSpan).LogFields`, `(*NoopSpan).LogFieldsAndFinish`, `(*SpanImpl).Finish`, `(*SpanImpl).LogField`, `(*SpanImpl).LogFields`, `(*SpanImpl).LogFieldsAndFinish`, `(*globalTracker).Emit`, `(*globalTracker).StartSpan`, `NewSpan`

#### `component/relay`
`(*TrackerReader).Read`, `(*TrackerWriter).Write`, `Copy`, `Relay`, `UnwrapConn`

#### `component/sniff`
`(*peekedConn).Close`, `(*peekedConn).LocalAddr`, `(*peekedConn).Read`, `(*peekedConn).RemoteAddr`, `(*peekedConn).SetDeadline`, `(*peekedConn).SetReadDeadline`, `(*peekedConn).SetWriteDeadline`, `(*peekedConn).Write`, `(*readOnlyConn).Close`, `(*readOnlyConn).LocalAddr`, `(*readOnlyConn).Read`, `(*readOnlyConn).RemoteAddr`, `(*readOnlyConn).SetDeadline`, `(*readOnlyConn).SetReadDeadline`, `(*readOnlyConn).SetWriteDeadline`, `(*readOnlyConn).Write`, `PeekClientHello`, `PeekClientHelloFromPacket`, `ReadClientHello`, `peekRawClientHello`

#### `component/sniff/internal/qtls`
`(*xorNonceAEAD).NonceSize`, `(*xorNonceAEAD).Open`, `(*xorNonceAEAD).Overhead`, `(*xorNonceAEAD).Seal`, `AEADAESGCMTLS13`, `HKDFExpandLabel`, `ReadUvarint`

#### `component/trieset`
`(*DomainSet).Has`, `(*DomainSet).has`, `(*set).Has`, `New`

#### `listener/stack`
`CreateStackWithType`

#### `listener/stack/gvisor`
`(*Conn).Close`, `(*Conn).LocalAddr`, `(*Conn).Read`, `(*Conn).RemoteAddr`, `(*Conn).SetDeadline`, `(*Conn).SetReadDeadline`, `(*Conn).SetWriteDeadline`, `(*Conn).Write`, `(*Gvisor).Accept`, `(*Gvisor).Close`, `(*Gvisor).ReadFrom`, `(*Gvisor).Start`, `(*Gvisor).WriteNotify`, `(*Gvisor).WriteTo`, `(*Gvisor).icmpHandlePacket`, `(*Gvisor).readPacketLoop`, `(*Gvisor).udpHandlePacket`, `(*udpPacketInfo).send`, `NewGvisor`, `getAddr`

#### `listener/stack/system`
`(*Conn).Close`, `(*Conn).LocalAddr`, `(*Conn).Read`, `(*Conn).RemoteAddr`, `(*Conn).SetDeadline`, `(*Conn).SetReadDeadline`, `(*Conn).SetWriteDeadline`, `(*Conn).Unwrap`, `(*Conn).Write`, `(*Peer).Dst`, `(*System).Accept`, `(*System).Close`, `(*System).ReadFrom`, `(*System).Start`, `(*System).WriteTo`, `(*System).handleICMPv4`, `(*System).handleTCPv4`, `(*System).handleUDPv4`, `(*tcpNat).LookBack`, `(*tcpNat).Save`, `NewSystem`, `newTCPNat`, `waitForBinding`

#### `listener/stack/system/tcpip`
`(*IPv4Packet).Checksum`, `(*IPv4Packet).DataLen`, `(*IPv4Packet).DestinationIP`, `(*IPv4Packet).Flags`, `(*IPv4Packet).FragmentOffset`, `(*IPv4Packet).HeaderLen`, `(*IPv4Packet).Identification`, `(*IPv4Packet).Payload`, `(*IPv4Packet).Protocol`, `(*IPv4Packet).PseudoSum`, `(*IPv4Packet).ResetChecksum`, `(*IPv4Packet).SetChecksum`, `(*IPv4Packet).SetDestinationIP`, `(*IPv4Packet).SetFlags`, `(*IPv4Packet).SetFragmentOffset`, `(*IPv4Packet).SetHeaderLen`, `(*IPv4Packet).SetIdentification`, `(*IPv4Packet).SetProtocol`, `(*IPv4Packet).SetSourceIP`, `(*IPv4Packet).SetTimeToLive`, `(*IPv4Packet).SetTotalLength`, `(*IPv4Packet).SetTypeOfService`, `(*IPv4Packet).SourceIP`, `(*IPv4Packet).TimeToLive`, `(*IPv4Packet).TotalLen`, `(*IPv4Packet).TypeOfService`, `(*IPv4Packet).Valid`, `Checksum`, `sumAVX2`, `sumAsmAvx2`, `sumCompat`

#### `listener/tun`
`(*Listener).Close`, `(*Listener).Equal`, `(*Listener).acceptTCP`, `(*Listener).acceptUDP`, `(*Listener).hijackTCPtoDNS`, `(*Listener).hijackUDPtoDNS`, `(*Listener).shouldHijack`, `(*Listener).start`, `(*packet).Data`, `(*packet).Drop`, `(*packet).LocalAddr`, `(*packet).WriteBack`, `New`, `createTUN`, `equalAddrSlice`, `reconfigureMTU`, `setAddress`, `setRoute`, `setupDriver`, `setupTUN`, `verifyDriver`

#### `script`
`ParseScript`

#### `script/expr`
`(*Expr).EvalExpr`, `ParseExpr`, `geoipFn`, `inCIDRFn`, `inIPSetFn`, `resolveIPFn`

#### `script/starlark`
`(*Expr).EvalExpr`, `(*metadataDict).Attr`, `(*metadataDict).AttrNames`, `(*metadataDict).Clear`, `(*metadataDict).CompareSameType`, `(*metadataDict).Delete`, `(*metadataDict).Freeze`, `(*metadataDict).Get`, `(*metadataDict).Hash`, `(*metadataDict).Items`, `(*metadataDict).Iterate`, `(*metadataDict).Keys`, `(*metadataDict).Len`, `(*metadataDict).SetKey`, `(*metadataDict).String`, `(*metadataDict).Truth`, `(*metadataDict).Type`, `(*metadataDict).Union`, `MakeContext`, `MakeExprEnv`, `MakeMetadata`, `MakeProxy`, `MakeProxyProvider`, `MakeRuleProvider`, `ParseExpr`, `findProcessNameFn`, `findProcessPathFn`, `geoipFn`, `inCIDRFn`, `inIPSetFn`, `printLogFn`, `resolveIPFn`

## Existing packages modified by Premium (functions in binary with no v1.18.0 counterpart; compiler wrapper noise removed)

- `adapter` (7): `(*Proxy).Addr`, `(*Proxy).Name`, `(*Proxy).StreamConn`, `(*Proxy).SupportUDP`, `(*Proxy).Type`, `(*Proxy).Unwrap`, `ParseDuration`
- `adapter/inbound` (6): `(*PacketAdapter).Data`, `(*PacketAdapter).Drop`, `(*PacketAdapter).WriteBack`, `NewTUNPacket`, `NewTUNSocket`, `parseConnAddr`
- `adapter/outbound` (21): `(*Wireguard).Addr`, `(*Wireguard).DialContext`, `(*Wireguard).DialOptions`, `(*Wireguard).ListenPacketContext`, `(*Wireguard).MarshalJSON`, `(*Wireguard).Name`, `(*Wireguard).StreamConn`, `(*Wireguard).SupportUDP`, `(*Wireguard).Type`, `(*Wireguard).Unwrap`, `(*Wireguard).initialize`, `(*wgBind).BatchSize`, `(*wgBind).Open`, `(*wgBind).ParseEndpoint`, `(*wgBind).Send`, `(*wgBind).SetMark`, `NewWireguard`, `base64ToHex`, `buildIpcRequest`, `closeWireguard`, `newVmess`
- `adapter/outboundgroup` (25): `(*Fallback).Addr`, `(*Fallback).DialOptions`, `(*Fallback).Name`, `(*Fallback).StreamConn`, `(*Fallback).Type`, `(*LoadBalance).Addr`, `(*LoadBalance).DialOptions`, `(*LoadBalance).Name`, `(*LoadBalance).StreamConn`, `(*LoadBalance).Type`, `(*Relay).Addr`, `(*Relay).DialOptions`, `(*Relay).Name`, `(*Relay).StreamConn`, `(*Relay).Type`, `(*Selector).Addr`, `(*Selector).DialOptions`, `(*Selector).Name`, `(*Selector).StreamConn`, `(*Selector).Type`, `(*URLTest).Addr`, `(*URLTest).DialOptions`, `(*URLTest).Name`, `(*URLTest).StreamConn`, `(*URLTest).Type`
- `adapter/provider` (70): `(*RuleClassicalProvider).Behavior`, `(*RuleClassicalProvider).Destroy`, `(*RuleClassicalProvider).Initial`, `(*RuleClassicalProvider).MarshalJSON`, `(*RuleClassicalProvider).Match`, `(*RuleClassicalProvider).Name`, `(*RuleClassicalProvider).Type`, `(*RuleClassicalProvider).Unfold`, `(*RuleClassicalProvider).Update`, `(*RuleClassicalProvider).VehicleType`, `(*RuleDomainProvider).Behavior`, `(*RuleDomainProvider).Destroy`, `(*RuleDomainProvider).Initial`, `(*RuleDomainProvider).MarshalJSON`, `(*RuleDomainProvider).Match`, `(*RuleDomainProvider).Name`, `(*RuleDomainProvider).Type`, `(*RuleDomainProvider).Update`, `(*RuleDomainProvider).VehicleType`, `(*RuleIPCIDRProvider).Behavior`, `(*RuleIPCIDRProvider).Destroy`, `(*RuleIPCIDRProvider).Initial`, `(*RuleIPCIDRProvider).MarshalJSON`, `(*RuleIPCIDRProvider).Match`, `(*RuleIPCIDRProvider).Name`, …
- `common/net` (5): `(*BufferedConn).Unwrap`, `(*BufferedConn).Write`, `BroadcastAddr`, `FromStdIPNet`, `IPv4ToUint`
- `component/dialer` (11): `(*autoDetectPacketConn).ReadFrom`, `(*autoDetectPacketConn).WriteTo`, `(*autoDetectPacketConn).bindInterface`, `TCPKeepAlive`, `bind4`, `bind6`, `dial`, `listenPacket`, `setAddrReuse`, `setDefaultInterface`, `setInterface`
- `component/fakeip` (2): `(*Pool).Broadcast`, `(*Pool).Equal`
- `component/iface` (2): `buildHolder`, `startAddrMonitor`
- `component/profile/cachefile` (1): `(*CacheFile).FlushFakeip`
- `component/resolver` (30): `(*Msg).Copy`, `(*Msg).CopyTo`, `(*Msg).Insert`, `(*Msg).IsEdns0`, `(*Msg).IsTsig`, `(*Msg).Len`, `(*Msg).NameNotUsed`, `(*Msg).NameUsed`, `(*Msg).Pack`, `(*Msg).PackBuffer`, `(*Msg).RRsetNotUsed`, `(*Msg).RRsetUsed`, `(*Msg).Remove`, `(*Msg).RemoveName`, `(*Msg).RemoveRRset`, `(*Msg).SetAxfr`, `(*Msg).SetEdns0`, `(*Msg).SetIxfr`, `(*Msg).SetNotify`, `(*Msg).SetQuestion`, `(*Msg).SetRcode`, `(*Msg).SetRcodeFormatError`, `(*Msg).SetReply`, `(*Msg).SetTsig`, `(*Msg).SetUpdate`, …
- `config` (6): `(*Rule).UnmarshalYAML`, `(*Shortcut).UnmarshalYAML`, `(*rule).Valid`, `parseRuleProvider`, `parseScript`, `parseTun`
- `context` (3): `(*ConnContext).StartSpan`, `(*DNSContext).StartSpan`, `(*PacketConnContext).StartSpan`
- `dns` (11): `(*Server).ActivateAndServe`, `(*Server).ListenAndServe`, `(*Server).Shutdown`, `(*Server).ShutdownContext`, `(*VirtualServer).ResolveMsg`, `(*client).Dial`, `(*client).DialContext`, `(*client).ExchangeWithConn`, `(*client).ExchangeWithConnContext`, `handleMsgWithFakeIP`, `msgToNetIP`
- `hub/executor` (1): `updateTun`
- `hub/route` (12): `cacheRouter`, `findRuleProviderByName`, `flushFakeip`, `getRuleProvider`, `getRuleProviders`, `patchScript`, `profileRouter`, `ruleProviderRouter`, `scriptRouter`, `subscribeTracing`, `testScript`, `updateRuleProvider`
- `listener` (3): `ReCreateTun`, `tcpListenerCreator`, `udpListenerCreator`
- `log` (4): `(*chWriter).Write`, `Debug`, `PrettyPrint`, `Warn`
- `rule` (32): `(*ClassicalRuleSet).Adapter`, `(*ClassicalRuleSet).Match`, `(*ClassicalRuleSet).Name`, `(*ClassicalRuleSet).Payload`, `(*ClassicalRuleSet).RuleType`, `(*ClassicalRuleSet).ShouldFindProcess`, `(*ClassicalRuleSet).ShouldResolveIP`, `(*ClassicalRuleSet).Unfold`, `(*Group).Adapter`, `(*Group).Match`, `(*Group).Name`, `(*Group).Payload`, `(*Group).RuleType`, `(*Group).ShouldFindProcess`, `(*Group).ShouldResolveIP`, `(*Group).Unfold`, `(*RuleSet).Adapter`, `(*RuleSet).Match`, `(*RuleSet).Name`, `(*RuleSet).Payload`, `(*RuleSet).RuleType`, `(*RuleSet).ShouldFindProcess`, `(*RuleSet).ShouldResolveIP`, `(*Script).Adapter`, `(*Script).Match`, …
- `transport/shadowsocks/core` (7): `(*AeadCipher).Decrypter`, `(*AeadCipher).Encrypter`, `(*AeadCipher).KeySize`, `(*AeadCipher).SaltSize`, `(*StreamCipher).Decrypter`, `(*StreamCipher).Encrypter`, `(*StreamCipher).IVSize`
- `transport/shadowsocks/shadowaead` (8): `(*Reader).NonceSize`, `(*Reader).Open`, `(*Reader).Overhead`, `(*Reader).Seal`, `(*Writer).NonceSize`, `(*Writer).Open`, `(*Writer).Overhead`, `(*Writer).Seal`
- `transport/shadowsocks/shadowstream` (8): `(*Reader).XORKeyStream`, `(*Writer).XORKeyStream`, `(*cfbStream).BlockSize`, `(*cfbStream).Decrypt`, `(*cfbStream).Encrypt`, `(*ctrStream).BlockSize`, `(*ctrStream).Decrypt`, `(*ctrStream).Encrypt`
- `transport/trojan` (2): `(*PacketConn).Read`, `(*PacketConn).Write`
- `transport/vmess` (15): `(*aeadReader).NonceSize`, `(*aeadReader).Open`, `(*aeadReader).Overhead`, `(*aeadReader).Seal`, `(*aeadWriter).NonceSize`, `(*aeadWriter).Open`, `(*aeadWriter).Overhead`, `(*aeadWriter).Seal`, `(*h2Conn).CanTakeNewRequest`, `(*h2Conn).Ping`, `(*h2Conn).ReserveNewRequest`, `(*h2Conn).RoundTrip`, `(*h2Conn).SetDoNotReuse`, `(*h2Conn).Shutdown`, `(*h2Conn).State`
- `tunnel` (3): `UpdateScript`, `matchRules`, `resolveScript`
- `tunnel/statistic` (7): `(*tcpTracker).AppendToChains`, `(*tcpTracker).Chains`, `(*tcpTracker).TrackRead`, `(*tcpTracker).TrackWrite`, `(*tcpTracker).Unwrap`, `(*udpTracker).AppendToChains`, `(*udpTracker).Chains`

Caveat: the second list still contains promoted-method wrappers generated by the compiler; treat it as a lead, not a precise diff.
