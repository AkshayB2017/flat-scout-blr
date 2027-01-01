// Starts the server. Settings are in server/config.js and the list of addresses is in server/app.js.
const http = require('http');
const { PORT, HOST } = require('./server/config');

http.createServer(require('./server/app')).listen(PORT, HOST, () => console.log('NeighbourhoodAnalyzer on http://localhost:' + PORT));
