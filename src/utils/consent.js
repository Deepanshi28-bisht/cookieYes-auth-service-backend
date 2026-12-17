const net = require('net');

// Drops the part of an IP address that points at one household:
//   IPv4 203.0.113.57        → 203.0.113.0
//   IPv6 2001:db8:85a3:8d3:… → 2001:db8:85a3::   (first 48 bits kept)
// Same idea as Google Analytics' IP anonymisation. Anything unparsable → ''.
function anonymiseIp(rawIp) {
  let ip = String(rawIp || '').trim();
  // Express reports IPv4 clients on a dual-stack socket as ::ffff:1.2.3.4.
  if (ip.startsWith('::ffff:') && net.isIPv4(ip.slice(7))) ip = ip.slice(7);

  if (net.isIPv4(ip)) {
    return ip.split('.').slice(0, 3).concat('0').join('.');
  }
  if (net.isIPv6(ip)) {
    const [head] = ip.split('::');
    const groups = head.split(':').filter(Boolean).slice(0, 3);
    return `${groups.join(':')}::`;
  }
  return '';
}

// accepted: every optional category on; rejected: every optional one off;
// partial: anything in between. "necessary" is always on, so it doesn't count.
// A site with no optional categories at all counts as accepted.
function consentStatus(choices) {
  const optional = choices.filter((choice) => choice.key !== 'necessary');
  const granted = optional.filter((choice) => choice.granted).length;
  if (granted === optional.length) return 'accepted';
  if (granted === 0) return 'rejected';
  return 'partial';
}

module.exports = { anonymiseIp, consentStatus };
