'use strict';
// For the scratch farm of the scenes that book on ComfyQ: NODE_OPTIONS="--require <this file>" node farm/bin/lol.js up --no-pick
// The farm then does not hear the real ComfyQ machines of the network, where a booking is a real job: it knows the stand-in's only.
const dgram = require('dgram'); const bind = dgram.Socket.prototype.bind;
dgram.Socket.prototype.bind = function (...a) { const p = a[0] && typeof a[0] === 'object' ? a[0].port : a[0]; return p === 41999 ? this : bind.apply(this, a); };
