rules:
<% for (var i = 0; i < config.ncnDomains.length; i++) { -%>
- DOMAIN-SUFFIX,<%-config.ncnDomains[i]%>,Proxy
<% } -%>
<% for (var i = 0; i < config.cnDomains.length; i++) { -%>
- DOMAIN-SUFFIX,<%-config.cnDomains[i]%>,DIRECT
<% } -%>
<% for (var i = 0; i < config.jpDomains.length; i++) { -%>
- DOMAIN-SUFFIX,<%-config.jpDomains[i]%>,ProxyForceJP
<% } -%>
- IP-CIDR,10.0.0.0/8,DIRECT
- IP-CIDR,172.16.0.0/12,DIRECT
- IP-CIDR,192.168.0.0/16,DIRECT
- IP-CIDR,127.0.0.0/8,DIRECT
- IP-CIDR,100.64.0.0/10,DIRECT
<% for (var i = 0; i < config.externalDirectCidrs.length; i++) { -%>
- IP-CIDR,<%-config.externalDirectCidrs[i]%>,DIRECT
<% } -%>
- GEOIP,CN,DIRECT
- MATCH,Proxy