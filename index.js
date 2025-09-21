const tmi = require('tmi.js');
const Teams = require('./db/teams');
const Users = require('./db/users');
const Spells = require('./db/spells');
const mongoose = require('mongoose');
require('./db');

/*const BOT_USERNAME = require("./constants.js");
const BOT_OAUTH = require("./constants.js");
const CHANNEL_NAME = require("./constants.js");*/

const capitalize = (s) => {
    if (typeof s !== 'string') return ''
    s = s.toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1)
}

const InWhatTeam = async (OurUser) => {
    let Team = await Teams.findOne({}).exec();
    let inTeams = [];
    for (testTeam of Team.teams){
        let UserInTeam = await testTeam.users.find((data) => data.username === OurUser.username && data.userid === OurUser.userid);
        if(UserInTeam){
            inTeams.push(testTeam.teamname);
        }
    }
    return inTeams[0];
}

const GetStat = async (statname, userteam) => {
    let Team = await Teams.findOne({}).exec();
    let OurTeam = Team.teams.find((data) => data.teamname === userteam);
    return {statvalue: OurTeam.stats[statname].stat, statfull: OurTeam.stats[statname].fullname};
}

const RollDie = (Times, Sides) => {
    let x = 0;
    for (; Times > 0; Times--) {
        x += Math.floor(Math.random() * Sides) + 1;
    }
    return x;
}

const StatMod = (stat) => {
    if (stat >= 1 && stat <= 3){
        return -3;
    } else if (stat >= 4 && stat <= 5) {
        return -2;
    } else if (stat >= 6 && stat <= 8){
        return -1;
    } else if (stat >= 9 && stat <= 12) {
        return 0;
    } else if (stat >= 13 && stat <= 15) {
        return 1;
    } else if (stat >= 16 && stat <= 17) {
        return 2;
    } else if (stat === 18) {
        return 3;
    }
}

const AnnounceRoll = async (Times, Sides, username, userteam, param) => {
    let roll = RollDie(Times, Sides);
    if (typeof(param) == "string") {
        let ourstat = await GetStat(param, userteam);
        let ourmod = StatMod(ourstat.statvalue);
        client.say("#sidecarstories", username + " (" + capitalize(userteam) + ") rolled a " + roll + " on " + Times + "d" + Sides + ". If we add the ability modifier of " + capitalize(userteam) + "'s " + capitalize(ourstat.statfull) + " we get " + (roll + ourmod));
    } else {
        if (typeof(param) == "number" && !isNaN(param)){
            let realroll = roll + param
            client.say("#sidecarstories", username + " (" + capitalize(userteam) + ") rolled a " + roll + " on " + Times + "d" + Sides + ". If we add the modifier of " + param + ", we get " + realroll);
        }
        else {
            client.say("#sidecarstories", username + " (" + capitalize(userteam) + ") rolled a " + roll + " on " + Times + "d" + Sides + ".");
        }
    }
}

let SavedUserTeam = [];
let findsavedteam;
let SavedUserSpell = [];
let findsavedSpell;

let options = {
    options: {
        debug: true
    },
    connection: {
        reconnect: true,
        secure: true
    },
    identity: {
        username: "sidicebot",
        password: "oauth:ieogxkllke91jpdd7e2p9yw2h0al96"
    },
    channels: [ "#sidecarstories" ]
};

let client = new tmi.client(options);

let AllTeams = ["lanethe", "sillius", "halwyr"];

// Connect the client to the server..
client.connect();

client.on('chat', async (channel, user, message, self) => {
    if (self) return;

    let UserCount = await Users.findOne({}).exec();
    if (!UserCount) {
        UserCount = new Users();
    }
    let OurUser = UserCount.viewers.find((data) => data.username === user.username && data.userid === parseInt(user['user-id']));
    if (!OurUser) {
        let modcheck = 0;
        if (user.mod){
            modcheck = 1;
        }
        client.say("#sidecarstories", "Hey " + user.username + "! Welcome to the stream! I'm Sidice Bot, the bot that helps you play dungeon world. Type !help to get help with the commands! Don't be afraid to ask any questions, and have fun!")
        UserCount.viewers.push({ username: user.username, userid: parseInt(user['user-id']), exp: 0, level: 0, mod: modcheck});
    } else {
        OurUser.exp += 5;
        if (OurUser.exp >= (OurUser.level + 1) * 40) {
            OurUser.level++;
            OurUser.exp = 0;
            client.say("#sidecarstories", OurUser.username + ", you leveled up! You're now level " + OurUser.level);
        }
    }
    await UserCount.save(function(err) {
        if (err) return console.log(err);
    });

    let userteam = await InWhatTeam(OurUser);

    if (message.toLowerCase() === "!resetlevel"){
        OurUser.level = 0;
        OurUser.exp = 0;
        client.say("#sidecarstories", OurUser.username + ", you're yet again at the very bottom of the food chain. You're now level " + OurUser.level);
    }

    if (message.toLowerCase() === "!levelprogress"){
        let progress = (OurUser.level + 1) * 40 - OurUser.exp;
        client.say("#sidecarstories", OurUser.username + ", you have " + progress + " xp left until level " + (OurUser.level + 1) + ".");
    }

    if (message.toLowerCase() === "!leaveteam"){
        let Team = await Teams.findOne({}).exec();
        if (!Team) {
            console.log("ERROR");
        }
        let index;
        for (testTeam of Team.teams){
            index = testTeam.users.findIndex((data) => data.userid === OurUser.userid);
            if (index != -1){
                testTeam.users.splice(index, 1);
                await Team.save(function(err) {
                    if (err) return console.log(err);
                    client.say("#sidecarstories", "You are no longer in Team " + capitalize(testTeam.teamname) + " " + OurUser.username );
                });
                break;
            }
        }
        if (index === -1) {
            client.say("#sidecarstories", "You aren't in a Team " + OurUser.username + "!");
        }
    }

    if (message.toLowerCase() === "!jointeam"){
        if (OurUser.level >= 1 || OurUser.mod){
            let Team = await Teams.findOne({}).exec();
            if (!Team){
                Team = new Teams();
            }
            client.say("#sidecarstories", OurUser.username + ", do you want to join Team Lanethe, Team Halwyr or Team Sillius? Just type the name of the team you wanna join! Example: \"Lanethe\"");
            SavedUserTeam.push(OurUser);
            return;
        } else {
            client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but you need to be level 1 or above to join a team. You can gain levels by chatting!");
            return;
        }
    }

    findsavedteam = SavedUserTeam.findIndex((data) => data.username === OurUser.username);
    if (findsavedteam != -1){
        let Team = await Teams.findOne({}).exec();
        let lmessage = message.toLowerCase();
        if (AllTeams.includes(lmessage)) {
            let OurTeam = Team.teams.find((data) => data.teamname === lmessage);
            if (!OurTeam){
                Team.teams.push({ teamname: lmessage, users: [], stats: {str: {stat: 0, fullname: "strength"}, dex: {stat: 0, fullname: "dexterity"}, con: {stat: 0, fullname: "constitution"}, int: {stat: 0, fullname: "intelligence"}, wis: {stat: 0, fullname: "wisdom"}, cha: {stat: 0, fullname: "charisma"}}, spellcasting: { spellcaster: 0, spelltype: "", spells: []}});
                OurTeam = Team.teams.find((data) => data.teamname === lmessage);
            }
            let inTeams = [];
            for (testTeam of Team.teams){
                let UserInTeam = await testTeam.users.find((data) => data.userid === OurUser.userid);
                if(UserInTeam){
                    inTeams.push(testTeam.teamname);
                }
            }
            if (inTeams[0]){
                if (inTeams[0] === lmessage){
                    let sameUNcheck = OurTeam.users.find((data) => data.userid === OurUser.userid && data.username != OurUser.username);
                    if (sameUNcheck){
                        await Team.save(function(err) {
                            if (err) return console.log(err);
                            client.say("#sidecarstories", OurUser.username + ", we have updated our database to accomodate your new username.");
                        });
                    }
                    client.say("#sidecarstories", "You're already in Team " + capitalize(lmessage) + " " + OurUser.username);
                } else {
                    client.say("#sidecarstories", "Sorry, " + OurUser.username + " but you'll have to leave your own team (Team " + capitalize(inTeams[0]) + ") first (!leaveteam).");
                }
            } else {
                OurTeam.users.push({ username: OurUser.username, userid: OurUser.userid });
                await Team.save(function(err) {
                    if (err) return console.log(err);
                    client.say("#sidecarstories", "Congratulations, " + OurUser.username + " joined Team " + capitalize(lmessage) );
                });
            }
            SavedUserTeam.splice(findsavedteam, 1);
        }
    }

    if(message.toLowerCase() === "!getteam"){
        if (userteam) {
            client.say("#sidecarstories", "You, " + OurUser.username + ", are in Team " + capitalize(userteam) );
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if (message.toLowerCase().startsWith("!getstat")){
        let param = message.slice(9);
        let ourstat = await GetStat(param, userteam);
        client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") has a " + ourstat.statvalue + " in " + capitalize(ourstat.statfull) + "!");
    }

    if (message.toLowerCase().startsWith("!changestat")){
        if (OurUser.mod){
            let c_teamname = message.split(' ')[1].toLowerCase();
            let c_stat = message.split(' ')[2].toLowerCase();
            let c_change = message.split(' ')[3].toLowerCase();
            let old_stat;
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === c_teamname);
            old_stat = c_Team.stats[c_stat].stat;
            c_Team.stats[c_stat].stat = parseInt(c_change);
            await Team.save(function(err) {
                if (err) return console.log(err);
                client.say("#sidecarstories", capitalize(c_Team.teamname) + "'s stat (" + capitalize(c_Team.stats[c_stat].fullname) + ") changed from " + old_stat  + " to " + c_Team.stats[c_stat].stat);
            });
        } else {
            client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but this command is for moderators only.");
            return;
        }
    }

    if(message.toLowerCase().startsWith("!act")){
        if (userteam) {
            let param = message.slice(5);
            client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") wants to " + param);
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!speak")){
        if (userteam){
            let param = message.slice(7);
            client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") says \"" + param + "\"");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!hackandslash") || message.toLowerCase().startsWith("!hackslash")){
        if (userteam){
            let param;
            if (message.toLowerCase().startsWith("!hackandslash")){
                param = message.slice(14);
            } else {
                param = message.slice(11);
            }
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") hacks and slashes the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are attacking.");
                return;
            }
            client.say("#sidecarstories", "You are attacking an enemy at melee range. To roll for this you roll 2d6 + your strength modifier. On a 10+, you deal your damage to the enemy and avoid their attack. At your option, you may choose to do +1d6 damage but expose yourself to the enemy’s attack. On a 7–9, you deal your damage to the enemy but the enemy makes an attack against you. On a 6 or less, the move fails but you get some XP.");
            AnnounceRoll(2, 6, OurUser.username, userteam, "str");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!defydanger")){
        if (userteam){
            let param = message.slice(12);
            let ourstat = await GetStat(param, userteam);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") defies danger with " + capitalize(ourstat.statfull) + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are defying danger with.");
                return;
            }
            await client.say("#sidecarstories", "Use this when you act despite an imminent threat or suffer a calamity. To roll for this you roll 2d6 + whichever ability you are using to get through the situation. Example: Dexterity might be used to jump out of the way of a carriage. On a 10+, you do what you set out to, the threat doesn’t come to bear. On a 7–9, you stumble, hesitate, or flinch: the GM will offer you a worse outcome, hard bargain, or ugly choice. On a 6 or less, the move fails but you get some XP.");
            await AnnounceRoll(2, 6, OurUser.username, userteam, param);
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!volley")){
        if (userteam) {
            let param = message.slice(8);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") uses volley on the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are attacking.");
                return;
            }
            client.say("#sidecarstories", "You are attacking an enemy at range. To roll for this you roll 2d6 + your dexterity modifier. On a 10+, you have a clear shot. Simply deal your damage. On a 7–9, choose one of the following (You will still deal your damage):");
            client.say("#sidecarstories", "A) You have to move to get the shot, placing you in danger as described by the GM");
            client.say("#sidecarstories", "B) You have to take what you can get: roll 1d6 and subtract that from your damage roll");
            client.say("#sidecarstories", "C) You have to take several shots, reducing your ammo by one");
            AnnounceRoll(2, 6, OurUser.username, userteam, "dex");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!defend")){
        if (userteam) {
            let param = message.slice(8);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") defends the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are defending.");
                return;
            }
            client.say("#sidecarstories", "You are defending a person or object. To roll for this you roll 2d6 + your constitution modifier. On a 10+, hold 3. On a 7–9, hold 1. As long as you stand in defense, when you or the thing you defend is attacked you may spend (one of) your hold(s) for one of the following effects:");
            client.say("#sidecarstories", "A) Redirect an attack from the thing you defend to yourself");
            client.say("#sidecarstories", "B) Halve the attack’s effect or damage");
            client.say("#sidecarstories", "C) Open up the attacker to an ally, giving that ally +1 forward against the attacker");
            client.say("#sidecarstories", "D) Deal damage to the attacker equal to your level");
            AnnounceRoll(2, 6, OurUser.username, userteam, "con");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!spoutlore")){
        if (userteam) {
            let param = message.slice(11);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") spouts lore about the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are spouting lore about.");
                return;
            }
            client.say("#sidecarstories", "You try to recall everything you know on a given subject or about an object. To roll for this you roll 2d6 + your intelligence modifier. On a 10+, the GM will tell you something interesting and useful about the subject relevant to your situation. On a 7–9, the GM will only tell you something interesting - it’s on you to make it useful. On a 6 or less, the move fails but you get some XP.");
            AnnounceRoll(2, 6, OurUser.username, userteam, "int");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!discernrealities") || message.toLowerCase().startsWith("!disreal")){
        if (userteam) {
            let param;
            if (message.toLowerCase().startsWith("!discernrealities")) {
                param = message.slice(18);
            } else {
                param = message.slice(9);
            }
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") discerns realities about the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are discerning realities about.");
                return;
            }
            client.say("#sidecarstories", "You are closely studying a situation, thing, or person. To roll for this you roll 2d6 + your wisdom modifier. On a 10+, ask the GM 3 questions from the list below. On a 7–9, ask 1: ");
            client.say("#sidecarstories", "A) What happened here recently?");
            client.say("#sidecarstories", "B) What is about to happen?");
            client.say("#sidecarstories", "C) What should I be on the lookout for?");
            client.say("#sidecarstories", "D) What here is useful or valuable to me?");
            client.say("#sidecarstories", "E) Who’s really in control here");
            client.say("#sidecarstories", "F) What here is not what it appears to be");
            AnnounceRoll(2, 6, OurUser.username, userteam, "wis");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!parlay")){
        if (userteam) {
            let target = message.split(' ')[1];
            let leverage = message.split(' ')[2];
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") parlays with the " + target + " using " + leverage + " as leverage!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain who you are parlaying with.");
                return;
            }
            client.say("#sidecarstories", "You are convincing, manipulating, or diplomatically forcing someone to do something for you. You need to have leverage for this to work (Leverage being something they need/want). To roll for this you roll 2d6 + your charisma modifier. On a 10+, they do what you ask if you first promise what they ask of you. On a 7–9, they will do what you ask, but will need some concrete assurance of your promise as soon as you parlay. On a 6 or less, the move fails but you get some XP.");
            AnnounceRoll(2, 6, OurUser.username, userteam, "cha");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!aidorinterfere") || message.toLowerCase().startsWith("!aid/int")){
        if (userteam) {
            let param;
            if (message.toLowerCase().startsWith("!aidorinterfere")) {
                param = message.slice(16);
            } else {
                param = message.slice(9);
            }
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") tries to aid or interfere with " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are aiding or interfering with.");
                return;
            }
            client.say("#sidecarstories", "You help or hinder someone you have a bond with. To roll for this you simply roll 2d6. On a 10+ they take +1 or -2 to their action. On a 7–9 they still take the modifier but you also expose yourself to danger, retribution, or cost. On a 6 or less, the move fails but you get some XP.");
            AnnounceRoll(2, 6, OurUser.username, userteam);
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!help")){
        let param = message.slice(6);
        client.say("#sidecarstories", "Hey! This is the help menu. Please go to the following link to get information on the other commands: \"https://sidecarstories.fandom.com/wiki/Chatbot_commands\". If you have any other questions, feel free to ask a moderator.");
    }

    // LANETHE MOVES

    if(message.toLowerCase().startsWith("!huntandtrack") || message.toLowerCase().startsWith("!huntrack")){
        if (userteam == "lanethe"){
            let param;
            if (message.toLowerCase().startsWith("!huntandtrack")) {
                param = message.slice(14);
            } else {
                param = message.slice(10);
            }
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") tries to hunt or track the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are hunting or tracking.");
                return;
            }
            client.say("#sidecarstories", "You follow a trail of clues left behind by passing creatures. To roll for this you roll 2d6 + your wisdom modifier. On a 7+ you follow the creature's trail until there's a significant change in it's direction or mode of travel. On a 10+, choose one of the following: ");
            client.say("#sidecarstories", "A) Gain a bit of useful information about your quarry.");
            client.say("#sidecarstories", "B) Determine what caused the trail to end.");
            AnnounceRoll(2, 6, OurUser.username, userteam, "wis");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Lanethe to do that.");
        }
    }
    
    if(message.toLowerCase().startsWith("!calledshot")){
        if (userteam == "lanethe"){
            let param = message.slice(12);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") tries to shoot the " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are shooting.");
                return;
            }
            client.say("#sidecarstories", "You attack a defenseless or surprised enemy at range. You can choose to deal your damage to a specific body part of the enemy. To roll for this you roll 2d6 + your dexterity modifier. On a 7+, choose one of the following bodyparts: ");
            client.say("#sidecarstories", "A) Head. On a 7+ the enemy is stunned. On a 10+ you also deal your damage.");
            client.say("#sidecarstories", "B) Arms. On a 7+ the enemy drops anything that they're holding in that hand. On a 10+ you also deal your damage.");
            client.say("#sidecarstories", "C) Head. On a 7+ the enemy is slowed. On a 10+ you also deal your damage.");
            AnnounceRoll(2, 6, OurUser.username, userteam, "dex");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Lanethe to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!blotoutthesun") || message.toLowerCase().startsWith("!blotsun")){
        if (userteam == "lanethe"){
            client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") blots out the sun!");
            client.say("#sidecarstories", "Whenever you volley you can spend extra ammo before rolling. For each extra ammo spent you can choose an extra target for your volley. Roll once and apply the damage to all targets.");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Lanethe to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!loyaltotheend") || message.toLowerCase().startsWith("!loyalcomp")){
        if (userteam == "lanethe"){
            client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") uses \"Loyal to the end\"!");
            client.say("#sidecarstories", "You let your animal companion take a blow that was meant for you. If it is reduced to 0 hitpoints it needs to roll *Last Breath*, and only succeeds at a 10+");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Lanethe to do that.");
        }
    }

    // SILLIUS MOVES

    if(message.toLowerCase().startsWith("!challenge")){
        if (userteam == "sillius"){
            let param = message.slice(11);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") uses \"What are you waiting for\" on " + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are challenging.");
                return;
            }
            client.say("#sidecarstories", "You cry out a challenge to your enemies. To roll for this you roll 2d6 + your constitution modifier. On a 10+ the enemies treat you as the most obvious threat to be dealt with and ignore your companions. Take +2 damage ongoing against the " + param + ". On a 7-9 only a few (the weakest or the biggest fools among the " + param + ") fall for your taunting.");
            AnnounceRoll(2, 6, OurUser.username, userteam, "con");
            client.say("#sidecarstories", "The uprising is due to start on the 14th of September.");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Sillius to do that.");
        }
    }

    if(message.toLowerCase().startsWith("!appetites")){
        if (userteam == "sillius"){
            client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") uses \"Herculean Appetites\"!");
            client.say("#sidecarstories", "Your current appetites are Conquest and Fame and Glory.");
            client.say("#sidecarstories", "You pursue your appetites. Whenever you roll for a move, instead of rolling 2d6 you instead roll 1d6 + 1d8. If the d6 is the higher of the pair, the GM will introduce a complication or danger.");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Sillius to do that.");
        }
    }

    // HALWYR MOVES

    if(message.toLowerCase().startsWith("!ritual")){
        if (userteam == "halwyr"){
            let param = message.slice(8);
            if (param){
                client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") uses a ritual to try to achieve" + param + "!");
            } else {
                client.say("#sidecarstories", OurUser.username + ", you need to explain what you are using the ritual for.");
                return;
            }
            client.say("#sidecarstories", "You draw on a place of power to achieve a magical effect. Ritual effects are always possible, but the GM will give you one to four of the following conditions: ");
            client.say("#sidecarstories", "A) It's going to take days or weeks.");
            client.say("#sidecarstories", "B) First you must ___");
            client.say("#sidecarstories", "C) You'll need help from ___");
            client.say("#sidecarstories", "D) It will require a lot of money.");
            client.say("#sidecarstories", "E) The best you can do is a lesser version, which will be unreliable and limited.");
            client.say("#sidecarstories", "F) You and your allies will risk danger from ___");
            client.say("#sidecarstories", "G) You'll have to disenchant ___ to do it.");
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in Team Halwyr to do that.");
        }
    }

    // SPELLS

    if (message.toLowerCase().startsWith("!addspell")){
        let param = message.split(' ')[1];
        let splname = message.split(' ').slice(5).join(' ');
        if (OurUser.mod && (param == "arcane" || param == "divine") && splname){
            let splvl = parseInt(message.split(' ')[2]);
            let dicen = parseInt(message.split(' ')[3]);
            let dicet = parseInt(message.split(' ')[4]);
            let SHPells = await Spells.findOne({}).exec();
            let SpellType = await SHPells.spelltype.find((data) => data.typename === param);
            if (!SpellType){
                SHPells.spelltype.push({typename: param, spellevels: []});
                SpellType = await SHPells.spelltype.find((data) => data.typename === param);
            }
            let OurLevel = await SpellType.spellevels.find((data) => data.spellevel === splvl);
            if (!OurLevel){
                SpellType.spellevels.push({spellevel: splvl, spells: []})
                OurLevel = await SpellType.spellevels.find((data) => data.spellevel === splvl);
            }
            let ourSpellFINALLY = OurLevel.spells.find((data) => data.spellname === splname);
            if (ourSpellFINALLY){
                ourSpellFINALLY.spellname = splname;
                ourSpellFINALLY.diceamount = dicen;
                ourSpellFINALLY.dicetype = dicet;
            } else {
                OurLevel.spells.push({spellname: splname, effect: "", diceamount: dicen, dicetype: dicet});
            }
            await SHPells.save(function(err) {
                if (err) {
                    client.say("#sidecarstories", "Something went wrong. Please try again.");
                } else {
                    if (!ourSpellFINALLY) {
                        SavedUserSpell.push({user: OurUser, spell: splname, shpellevel: splvl, shpeltype: param});
                        client.say("#sidecarstories", "Congratulations, " + OurUser.username + ", your spell (" + capitalize(splname) + ") has been added! The next message that you type will be used as the description of the spell that you just added.");
                    } else {
                        client.say("#sidecarstories", "Congratulations, " + OurUser.username + ", your spell (" + capitalize(splname) + ") has been updated.");
                    }
                }
            });
        } else {
            client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but you are either not a moderator or you missed one of the parameters.");
        }
    }

    findsavedSpell = SavedUserSpell.find((data) => data.user.username === OurUser.username);
    let someindex = SavedUserSpell.findIndex((data) => data.user.username === OurUser.username);
    if (findsavedSpell){
        let SHPells = await Spells.findOne({}).exec();
        let SpellType = await SHPells.spelltype.find((data) => data.typename === findsavedSpell.shpeltype);
        if (!SpellType){
            SHPells.spelltype.push({typename: param, spellevels: []});
            SpellType = await SHPells.spelltype.find((data) => data.typename === findsavedSpell.shpeltype);
        }
        let OurLevel = await SpellType.spellevels.find((data) => data.spellevel === findsavedSpell.shpellevel);
        if (!OurLevel){
            SpellType.spellevels.push({spellevel: splvl, spells: []})
            OurLevel = await SpellType.spellevels.find((data) => data.spellevel === findsavedSpell.shpellevel);
        }
        let ourSpellFINALLY = OurLevel.spells.find((data) => data.spellname === findsavedSpell.spell);
        ourSpellFINALLY.effect = message;
        await SHPells.save(function(err) {
            if (err) {
                client.say("#sidecarstories", "Something went wrong. Please try again.");
            } else {
                SavedUserSpell.splice(someindex, 1);
                client.say("#sidecarstories", "Congratulations, " + OurUser.username + ", your spell (" + capitalize(findsavedSpell.spell) + ") now has a description.");
            }
        });
    }

    if (message.toLowerCase().startsWith("!addteamspell")){
        if (OurUser.mod) {
            let c_teamname = message.split(' ')[1].toLowerCase();
            let c_spellname = message.split(' ').slice(2).join(' ');
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === c_teamname);
            if (c_Team.spellcasting.spellcaster) {
                c_Team.spellcasting.spells.push(c_spellname);
                await Team.save(function(err) {
                    if (err) return console.log(err);
                    client.say("#sidecarstories", "Congratulations, the spell (" + capitalize(c_spellname) + ") was added to Team " + capitalize(c_teamname) + "'s list of spells!");
                });
            } else {
                client.say("#sidecarstories", "I'm sorry, but Team " + capitalize(c_teamname) + " does not have spellcasting abilities");
            }
        } else {
            client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but this command is for moderators only.");
        }
    }

    if (message.toLowerCase().startsWith("!removeteamspell")){
        if (OurUser.mod) {
            let c_teamname = message.split(' ')[1].toLowerCase();
            let c_spellname = message.split(' ').slice(2).join(' ');
            console.log(c_spellname)
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === c_teamname);
            let t_spell = c_Team.spellcasting.spells.findIndex((data) => data === c_spellname);
            if (c_Team.spellcasting.spellcaster) {
                if (t_spell != -1){
                    c_Team.spellcasting.spells.splice(t_spell,1);
                    await Team.save(function(err) {
                        if (err) return console.log(err);
                        client.say("#sidecarstories", "Congratulations, the spell (" + capitalize(c_spellname) + ") has been removed from Team " + capitalize(c_teamname) + "'s list of spells!");
                    });
                } else {
                    client.say("#sidecarstories", "I'm sorry " + OurUser.username + ", but that spell is not in Team " + capitalize(c_teamname) + "'s list of spells.");
                }
            } else {
                client.say("#sidecarstories", "I'm sorry, but Team " + capitalize(c_teamname) + " does not have spellcasting abilities");
            }
        } else {
            client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but this command is for moderators only.");
        }
    }

    if (message.toLowerCase().startsWith("!castspell")){
        let param = capitalize(message.slice(11));
        if (userteam) {
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === userteam);
            if (c_Team.spellcasting.spellcaster){
                let usedspell1 = c_Team.spellcasting.spells.find((data) => data.toLowerCase() === param.toLowerCase());
                if (usedspell1) {
                    let magicfield = c_Team.spellcasting.spelltype;
                    let SHPells = await Spells.findOne({}).exec();
                    let SpellType = await SHPells.spelltype.find((data) => data.typename === magicfield);
                    let usedspell = [];
                    for (Level of SpellType.spellevels) {
                        let someting = Level.spells.find((data) => data.spellname.toLowerCase() === param.toLowerCase());
                        if (someting){
                            usedspell = someting;
                        }
                    }
                    if (usedspell) {
                        client.say("#sidecarstories", OurUser.username + " (" + capitalize(userteam) + ") uses " + capitalize(usedspell.spellname) + "!");
                        client.say("#sidecarstories", usedspell.effect)
                        if (magicfield == "arcane"){
                            AnnounceRoll(2, 6, OurUser.username, userteam, "int");
                        } else {
                            AnnounceRoll(2, 6, OurUser.username, userteam, "wis");
                        }
                        if (usedspell.dicetype) {
                            AnnounceRoll(usedspell.diceamount, usedspell.dicetype, OurUser.username, userteam);
                        }
                    } else {
                        client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but that is not a valid spell.");
                    }
                } else {
                    client.say("#sidecarstories", "I'm sorry, " + OurUser.username + ", but that spell is not on your spell list.");
                }
            } else {
                client.say("#sidecarstories", "I'm sorry, but Team " + capitalize(userteam) + " does not have spellcasting abilities");
            }
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if (message.toLowerCase().startsWith("!spellist")){
        if (userteam) {
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === userteam);
            if (c_Team.spellcasting.spellcaster){
                client.say("#sidecarstories", "Team " + capitalize(userteam) + " has the following spells prepared: " + c_Team.spellcasting.spells.join(", "));
            } else {
                client.say("#sidecarstories", "I'm sorry, but Team " + capitalize(userteam) + " does not have spellcasting abilities");
            }
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    // DICE ROLL
    if (message.toLowerCase().startsWith("!roll")){
        let realmessage = message.split(' ')[1]
        let amount = realmessage.split('d')[0]
        let type = realmessage.split('d')[1].split('+')[0]
        let modifier = parseInt(realmessage.split('d')[1].split('+')[1])
        AnnounceRoll(amount, type, OurUser.username, userteam, modifier);
    }

    // HP

    if (message.toLowerCase().startsWith("!gethp")){
        if (userteam) {
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === userteam);
            let hpobj = c_Team.stats.hp;
            client.say("#sidecarstories", capitalize(userteam) + " currently has " + hpobj.current + "/" + hpobj.maxhp + " hp.")
        } else {
            client.say("#sidecarstories", "Sorry, " + OurUser.username + ", but you must be in a team to do that.");
        }
    }

    if (message.toLowerCase().startsWith("!heal")){
        if (OurUser.mod){
            let healteam = message.split(' ')[1].toLowerCase();
            let amount = parseInt(message.split(' ')[2]);
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === healteam);
            let hpobj = c_Team.stats.hp;
            hpobj.current += amount;
            await Team.save(function(err) {
                if (err) return console.log(err);
                client.say("#sidecarstories", "Hooray! Team " + capitalize(healteam) + " has been healed by " + amount + " hp! Team " + capitalize(healteam) + " now has " + hpobj.current + " hp.");
            });
        }
    }

    if (message.toLowerCase().startsWith("!damage")){
        if (OurUser.mod){
            let healteam = message.split(' ')[1].toLowerCase();
            let amount = parseInt(message.split(' ')[2]);
            let Team = await Teams.findOne({}).exec();
            let c_Team = Team.teams.find((data) => data.teamname === healteam);
            let hpobj = c_Team.stats.hp;
            hpobj.current -= amount;
            await Team.save(function(err) {
                if (err) return console.log(err);
                client.say("#sidecarstories", "Oh no! Team " + capitalize(healteam) + " has been hit, dealing " + amount + " damage to them! Team " + capitalize(healteam) + " now has " + hpobj.current + " hp.");
            });
        }
    }
});

// USER EXAMPLE
/*{
  'badge-info': null,
  badges: null,
  'client-nonce': 'f9c9824ee563f7ad80778a92c9ef5167',
  color: '#1E90FF',
  'display-name': 'amAdblUeberry',
  emotes: null,
  flags: null,
  id: '7e9aa4c7-511f-4c6a-80d0-04196a49cf97',
  mod: false,
  'room-id': '191769933',
  subscriber: false,
  'tmi-sent-ts': '1593606219178',
  turbo: false,
  'user-id': '167629633',
  'user-type': null,
  'emotes-raw': null,
  'badge-info-raw': null,
  'badges-raw': null,
  username: 'amadblueberry',
  'message-type': 'chat'
}*/
