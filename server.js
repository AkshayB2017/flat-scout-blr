// Starts the server. Settings are in server/config.js and the list of addresses is in server/api.js.
const http = require('http');
require('./server/env'); // first, because it loads the Ola key
const { PORT, HOST } = require('./server/config');

http.createServer(require('./server/app')).listen(PORT, HOST, () => console.log('NeighbourhoodAnalyzer on http://localhost:' + PORT));
