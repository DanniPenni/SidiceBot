const mongoose = require('mongoose');
module.exports = mongoose.model('Spells', { 
    spelltype:[{
        typename: {type: String},
        spellevels: [{
            spellevel: {type: Number},
            spells: [{
                spellname: {type: String},
                effect: {type: String},
                diceamount: {type: Number},
                dicetype: {type: Number}
            }]
        }]
    }]
});
