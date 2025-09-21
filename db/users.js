const mongoose = require('mongoose');
module.exports = mongoose.model('Users', { 
    viewers: [{ username: {type: String}, userid: {type: Number}, exp: {type: Number}, level: {type: Number}, mod: {type: Number}}]
});
