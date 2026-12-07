proxies:
- name: Shadowsocks-aes-gz
  type: ss
  server: <%-config.gzHost%>
  port: 8389
  password: <%-config.aesPassword%>
  cipher: aes-256-gcm
- name: Shadowsocks-chacha-gz
  type: ss
  server: <%-config.gzHost%>
  port: 8388
  password: <%-config.chachaPassword%>
  cipher: xchacha20-ietf-poly1305
- name: Shadowsocks-aes-jp
  type: ss
  server: <%-config.jpHost%>
  port: 8389
  password: <%-config.aesPassword%>
  cipher: aes-256-gcm
- name: Shadowsocks-chacha-jp
  type: ss
  server: <%-config.jpHost%>
  port: 8388
  password: <%-config.chachaPassword%>
  cipher: xchacha20-ietf-poly1305

<% for (var i = 0; i < config.hkHost.length; i++) {-%>
<% for (var j = config.aesPortRange[0]; j <= config.aesPortRange[1]; j++) { -%>
- name: Shadowsocks-aes-hk<%-i%>-<%-j%>
  type: ss
  server: <%-config.hkHost[i]%>
  port: <%-j%>
  password: <%-config.aesPassword%>
  cipher: aes-256-gcm
<% } -%>
<% for (var j = config.aesHKPortRange[0]; j <= config.aesHKPortRange[1]; j++) { -%>
- name: Shadowsocks-aes-hk-local-<%-i%>-<%-j%>
  type: ss
  server: <%-config.hkHost[i]%>
  port: <%-j%>
  password: <%-config.aesPassword%>
  cipher: aes-256-gcm
<% } -%>
<% } -%>

<% for (var i = 0; i < config.hkHost.length; i++) {-%>
<% for (var j = config.chachaPortRange[0]; j <= config.chachaPortRange[1]; j++) { -%>
- name: Shadowsocks-chacha-hk<%-i%>-<%-j%>
  type: ss
  server: <%-config.hkHost[i]%>
  port: <%-j%>
  password: <%-config.chachaPassword%>
  cipher: xchacha20-ietf-poly1305
<% } -%>
<% for (var j = config.chachaHKPortRange[0]; j <= config.chachaHKPortRange[1]; j++) { -%>
- name: Shadowsocks-chacha-hk-local-<%-i%>-<%-j%>
  type: ss
  server: <%-config.hkHost[i]%>
  port: <%-j%>
  password: <%-config.chachaPassword%>
  cipher: xchacha20-ietf-poly1305
<% } -%>
<% } -%>
