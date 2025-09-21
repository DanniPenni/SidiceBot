const mongoose = require('mongoose');
module.exports = mongoose.model('Teams', { 
    teams: [{ 
        teamname: {type: String}, 
        users: [{
            username: {type: String}, 
            userid: {type: Number} 
        }],
        stats: {
            str: { stat: {type: Number}, fullname: {type: String} },
            dex: { stat: {type: Number}, fullname: {type: String} },
            con: { stat: {type: Number}, fullname: {type: String} },
            int: { stat: {type: Number}, fullname: {type: String} },
            wis: { stat: {type: Number}, fullname: {type: String} },
            cha: { stat: {type: Number}, fullname: {type: String} },
            hp: { maxhp: {type: Number}, current: {type: Number}, armour: {type: Number} }
        },
        spellcasting: {
            spellcaster: {type: Number},
            spelltype: {type: String},
            spells: [{type: String}]
        }
    }]
});

//{spellname: {type: String}, effect: {type: String}, diceamount: {type: Number}, dicetype: {type: Number}}