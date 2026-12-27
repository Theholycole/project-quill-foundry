// Project Quill for Foundry. Only the GM's browser runs it. foundry_module.py puts the sounds and the logger in place.
const ID="project-quill";
const startSounds=KEY_FROM_SETTINGS=>{
// Quill macro. Use Copy macro in Quill, then paste all of it into one private Foundry Script macro.
// Run it once after Foundry loads. The panel starts the recording log and turns the sounds on or off.
// This first part is the sounds. The second part is the logger.
// It sends Quill on this PC only what kind of result happened, and which of Quill's own places and moods suit the active scene.
// Never names, text or numbers rolled. A sound that you chose in Quill for something is asked for by the name you gave it there.
(() => {
  const KEY=KEY_FROM_SETTINGS, URL="http://127.0.0.1:47831/foundry";
  if (!game.user.isGM || game.system.id!=="pf2e")
    return ui.notifications.warn("Quill sounds need a GM in a PF2e world.");
  if (window.quillModule && typeof KEY_FROM_SETTINGS==="undefined") return;
  if (KEY.startsWith("QUILL"+"-")) return ui.notifications.warn("Use Copy macro in Quill, so the macro has your pairing key.");
  // Running the macro again replaces the copy that is already on.
  window.quillSounds?.stop();
  // The module starts by itself, so it does not complain when Quill is closed.
  const quiet=!!window.quillModule;
  let warned="", connected=false, hooks=null, pulse;
  async function send(data){
    if (!hooks || !game.user.isGM) return;
    try {
      const reply=await fetch(URL,{method:"POST",body:JSON.stringify(data),redirect:"error",cache:"no-store",credentials:"omit",
        headers:{"Content-Type":"application/json","X-Quill-Key":KEY}});
      if (reply.status===403) throw Error("key");
      if (reply.status===200) meet(await reply.json());
      if (!connected && !quiet) ui.notifications.info("Quill sounds are connected.");
      connected=true;warned="";
      sounds.changed?.();
    } catch(error) {
      connected=false;
      sounds.changed?.();
      const problem=error.message==="key" ? "key" : "closed";
      if (warned===problem || quiet && problem==="closed") return;
      warned=problem;
      ui.notifications.warn(problem==="key" ? "Quill has a different pairing key. Copy it from Quill again." :
        "Quill is not answering. In Quill, open Audio and turn on Play sounds on this PC or press Turn on Foundry sounds. If Firefox asks to reach apps on this device, allow it.");
    }
  }
  const publicMessage=m=>!m.blind && !m.whisper?.length && m.isContentVisible!==false &&
    !["gm","blind","self"].includes(m.flags?.pf2e?.context?.messageMode ?? m.flags?.pf2e?.context?.rollMode) &&
    !["gmroll","blindroll","selfroll"].includes(m.flags?.pf2e?.context?.rollMode);
  // A stable number per creature, so it keeps one voice. It cannot be turned back into an id.
  function voiceOf(text=""){
    let n=2166136261;
    for (const c of text) n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
    return n%10000;
  }
  const list=value=>typeof value==="object" && value?.[Symbol.iterator] ? [...value] : [];
  // PF2e has one trait for all animals, so the name tells which one it is. Only the kind is sent, such as "cat".
  const HINTS=Object.entries({
    dragon:"dragons? dragonets? wyrms? \\w*wyrms? wyverns? \\w*drakes? linnorms?",
    zombie:"zombies? ghouls? ghasts? mumm(y|ies)",
    skeleton:"skeletons? skeletal",
    ghost:"ghosts? wraiths? banshees? specters? poltergeists?",
    gargoyle:"gargoyles?",
    giant:"trolls? ogres?(?!\\sspider) cyclops(es)? ettins? titans?",
    construct:"golems? clockwork animated",
    snake:"snakes? serpents? vipers? cobras? pythons? anacondas? asps? adders? rattlesnakes? boas?",
    frog:"frogs? toads?",
    reptile:"lizards? crocodiles? alligators? geckos? iguanas? chameleons? turtles? tortoises? basilisks? hydras?",
    crow:"crows? ravens? rooks? magpies? jackdaws?",
    bird:"\\w*birds? eagles? hawks? falcons? owls? vultures? condors? griffons? griffins? roc harp(y|ies) cockatrices? roosters? chickens? parrots? geese goose swans? ostrich(es)? axe ?beaks? pteranodons?",
    cat:"\\w*cats? lions? lioness(es)? tigers? panthers? leopards? lynx(es)? jaguars? cheetahs? cougars? pumas? smilodons? manticores? sphinx(es)?",
    rat:"rats? mouse mice bats? weasels? squirrels? badgers? wolverines? rabbits? hares? otters? beavers?",
    ape:"apes? monkeys? gorillas? chimpanzees? baboons? orangutans?",
    bull:"minotaurs? bulls? cows? cattle ox(en)? bisons? buffalos? aurochs rhinoceros(es)? rhinos? hippopotamus hippos? elephants? mammoths? mastodons? moose elks? deer stags?(?!\\sbeetle) camels? goats? rams? sheep gorgons?",
    pig:"pigs? boars? hogs? warthogs? daeodons?",
    horse:"(?!sea)\\w*horses? pon(y|ies) mules? donkeys? pegasus unicorns? hippogriffs? nightmares? zebras?",
    seal:"seals? walrus(es)? sea lions?",
    octopus:"octopus(es)? squids? krakens? cuttlefish",
    fish:"\\w*fish(es)? sharks? piranhas? eels? barracudas? megalodons? gar whales? orcas? dolphins? crabs? lobsters?",
    flier:"\\w*wasps? hornets? \\w*bees? \\w*fl(y|ies) moths? locusts? mosquito(e?s)? gnats? cicadas?",
    insect:"\\w*spiders? scorpions? ants? beetles? centipedes? millipedes? mantis(es)? insects? ankhravs? ticks? leech(es)? worms? \\w*worms? tarantulas? cockroach(es)? roach(es)?",
    dog:"dogs? \\w*hounds? \\w*wol(f|ves) wargs? worgs? hyenas? hyaenodons? jackals? fox(es)? coyotes?",
  }).map(([kind,words])=>[kind,new RegExp("\\b(were)?("+words.replace(/(sea|axe) (\??)/g,"$1_$2").split(" ").join("|").replaceAll("_"," ")+")\\b")]);
  // Worn armor on characters, and equipped armor on NPCs that carry it as an item.
  function armorOf(actor){
    const worn=actor.wornArmor ?? list(actor.itemTypes?.armor).find(a=>a.isEquipped ?? a.system?.equipped?.inSlot);
    const group=worn?.group ?? worn?.system?.group ?? "", note=String(actor.system?.attributes?.ac?.details ?? "").toLowerCase();
    if (["chain","plate","composite"].includes(group) || /\b(plate|chain ?mail|scale mail|breastplate|full plate)\b/.test(note)) return "metal";
    return ["leather","skeletal","wood"].includes(group) ? "leather" : "";
  }
  // Characters have a gender field. NPCs only have their blurb, such as "Female human vampire", and their notes.
  const WOMAN=/(♀|\b(she|her|hers|herself|wom[ae]n|females?|femal|femail|fem|femme|feminine|girls?|gals?|lad(y|ies)|lass(ie)?|chicks?|demigirl|transfem|transfeminine|mtf|sister|mother|daughter|queen|princess|duchess|countess|baroness|empress|matron|matriarch|priestess|sorceress|mrs|ms|miss|madam|mistress|wife|widow|maiden)\b)/g,
    MAN=/(♂|\b(he|him|his|himself|m[ae]n|males?|mael|masc|masculine|boys?|guys?|dudes?|lads?|gentlem[ae]n|gents?|blokes?|chaps?|fellas?|demiboy|transmasc|transmasculine|ftm|brother|father|son|king|prince|duke|count|baron|emperor|patriarch|priest|sorcerer|mr|mister|sir|lord|husband|widower)\b)/g;
  // Notes tell stories about other people too, so only the plainest words count there.
  const SHE=/\b(she|her|hers|herself|woman|female)\b/g, HE=/\b(he|him|his|himself|man|male)\b/g;
  function sexOf(details){
    const [gender,blurb,notes]=[details?.gender?.value ?? details?.gender,details?.blurb,details?.publicNotes]
      .map(value=>typeof value==="string" ? value.replace(/<[^>]*>|@\w+\[[^\]]*\]/g," ").toLowerCase() : "");
    // A single letter counts only where a gender is expected, such as "F", "(m)" or "M, he/him".
    for (const said of [gender,blurb]) {
      const letter=said.match(/^[^a-z♀♂]*([fmw])(?![a-z'])/)?.[1];
      if (letter) return letter==="m" ? "man" : "woman";
    }
    for (const [said,she,he] of [[gender,WOMAN,MAN],[blurb,WOMAN,MAN],[notes,SHE,HE]]) {
      const women=said.match(she)?.length ?? 0, men=said.match(he)?.length ?? 0;
      if (women>men*2) return "woman";
      if (men>women*2) return "man";
    }
    return "";
  }
  function creature(actor,token){
    if (!actor || token?.hidden) return null;
    const traits=list(actor.traits).length ? list(actor.traits) : list(actor.system?.traits?.value);
    const slug=String(actor.slug ?? actor.name ?? "").toLowerCase().replace(/-/g," ");
    // People can be called Wolf or Raven. Only shapeshifters, talking animals and beast people such as minotaurs take a hint from their name.
    const has=x=>traits.includes(x);
    const named=!has("humanoid") || ["werecreature","beastkin","awakened-animal"].some(has) || has("beast") && !has("human") || /\b(minotaurs?|harp(y|ies))\b/.test(slug);
    // A clockwork serpent is a machine first.
    const fits=hint=>named && !(has("construct") && !["construct","skeleton","gargoyle"].includes(hint));
    return {traits:[...HINTS.filter(([hint,words])=>fits(hint) && words.test(slug)).map(([hint])=>hint),...traits],
      size:actor.size ?? actor.system?.traits?.size?.value ?? "med",character:actor.type==="character",armor:armorOf(actor),
      sex:sexOf(actor.system?.details),pack:packOf(actor),
      voice:voiceOf(token?.uuid ?? actor.uuid)};
  }
  function find(uuid){
    try {return uuid ? fromUuidSync(uuid) : null;} catch {return null;}
  }
  // Everything about the item, from its own data and from the options PF2e saved with the message.
  function facts(m){
    const flags=m.flags.pf2e, item=m.item, system=item?.system;
    const saved=[...list(flags.context?.options),...list(flags.origin?.rollOptions)];
    const from=start=>saved.map(o=>String(o).match(/^(?:origin:)?(?:item|spell):(.+)$/)?.[1]).filter(Boolean)
      .filter(o=>o.startsWith(start)).map(o=>o.slice(start.length)).filter(o=>!o.includes(":"));
    const damage=Object.values(system?.damage && typeof system.damage==="object" ? system.damage : {}).map(d=>d?.type);
    const rolls=Object.values(system?.damageRolls ?? {}).map(d=>d?.damageType);
    const unique=(...values)=>[...new Set(values.flat())].filter(x=>typeof x==="string" && x);
    return {item,saved,from,
      types:unique(from("damage:type:"),damage,rolls,system?.damage?.damageType),
      traits:unique(from("trait:"),list(system?.traits?.value),list(item?.traits)),
      known:!!item || saved.some(o=>/^(origin:)?item:/.test(o)),
      damaging:saved.includes("damaging-effect") || saved.includes("origin:item:damaging-effect")};
  }
  function weapon({item,from,saved,traits}){
    const group=item?.group ?? item?.system?.group ?? from("group:")[0] ?? "";
    const has=o=>saved.includes("item:"+o);
    const ranged=item?.isRanged ?? has("ranged");
    const slug=[item?.slug,item?.system?.slug,item?.name,...from("slug:")].join(" ").toLowerCase();
    if (group==="firearm") return "gun";
    if (ranged && (group==="bow" || group==="crossbow" || /bow/.test(slug))) return "bow";
    if (ranged) return "thrown";
    if (/\b(jaws?|bite|fangs?|claws?|talons?|beak|horns?|tusks?|mandibles?|pincers?|stinger|teeth|maw)\b/.test(slug)) return "natural";
    if (has("category:unarmed") || item?.system?.category==="unarmed" || traits.includes("unarmed") || group==="brawling") return "unarmed";
    return "melee";
  }
  // An area spell sounds once per casting, not once for each creature that saves.
  const heard=new Map();
  function firstCheck(key,rest=60000){
    if (!key) return true;
    const now=Date.now(), last=heard.get(key);
    heard.set(key,now);
    return last===undefined || now-last>rest;
  }
  function read(m){
    const flags=m.flags?.pf2e ?? {}, c=flags.context, origin=flags.origin;
    const key=origin?.uuid;
    if (!m.rolls?.length) {
      const spell=c?.type==="spell-cast" || (!c && origin?.type==="spell" && flags.casting);
      // An ability posted to chat starts a new use of it. With a folder of its own it sounds now, otherwise with its rolls.
      if (!spell && key) {
        const item=m.item, traits=list(item?.system?.traits?.value);
        const mine=item && item.type!=="spell" ? mineOf(item.name) : "";
        if (!mine && !["action","feat","consumable"].includes(item?.type)) return;
        const own=deed(m.actor ?? item.actor,from(item.name));
        const passive=(item.system?.actionType?.value ?? "")==="passive";
        // An aura that the GM shows in chat is meant to be noticed. Senses, defenses and other quiet facts are not.
        const ability=own.act || passive && ((m.actor ?? item.actor)?.type!=="npc" || QUIET.test(item.name)) ? "" : abilityOf(item.name,m.actor ?? item.actor,[],traits,!passive);
        if (!firstCheck("act "+key,1500)) return;
        heard.delete(key);
        if (own.act || ability || mine) {
          heard.set(key,Date.now());
          return {kind:"act",...own,ability,mine,traits};
        }
      }
      if (!spell || !list(origin?.rollOptions).includes("origin:action:slug:cast-a-spell")) return;
      const f=facts(m), check=f.item?.system?.defense?.save || f.traits.includes("attack") ||
        f.saved.some(o=>/item:defense:(fortitude|reflex|will)$/.test(o));
      // Healing sounds as it is cast, even when the spell can also harm the undead.
      const mine=mineOf(f.item?.name);
      if (mine && key) heard.set("mine "+key,Date.now());
      const now=!check || !!mine || f.traits.includes("healing");
      if (now) heard.set(key,Date.now()); else heard.delete(key);
      const tradition=flags.casting?.tradition ?? ["arcane","divine","occult","primal"].find(x=>f.from("trait:").includes(x));
      const actor=m.actor ?? m.speakerActor;
      return {kind:"cast",...castDeed(actor,tradition),impact:impactDeed(actor,f,tradition).impact,tradition,types:f.types,traits:f.traits,mine,element:now};
    }
    // Demoralize, Grapple, Trip and other skill actions.
    const action=c && (c.type==="skill-check" || (c.type==="attack-roll" && c.action && c.action!=="strike")) &&
      (c.action ?? list(c.options).map(o=>String(o).match(/^action:([a-z-]+)$/)?.[1]).find(Boolean));
    if (action) {
      const name=String(action).replace(/-/g," "), actor=m.actor ?? m.speakerActor;
      const own=deed(actor,from(name)), ability=own.act ? "" : abilityOf(name,actor), mine=mineOf(name);
      return own.act || ability || mine ? {kind:"act",...own,ability,mine} : undefined;
    }
    if (!c?.outcome) return;
    if (c.type==="saving-throw") {
      const f=facts(m), spell=f.item?.type==="spell" || origin?.type==="spell";
      const mine=mineOf(f.item?.name), first=!!key && firstCheck(key) && !(mine && spell && played(key));
      return {kind:"save",...impactDeed(f.item?.actor ?? find(origin?.actor),f),outcome:c.outcome,types:f.types,traits:f.traits,mine,
        damaging:spell ? f.damaging || f.types.length>0 : null,
        source:spell ? "spell" : f.item?.type==="weapon" || origin?.type==="weapon" || f.saved.includes("item:type:weapon") ? "weapon" : "ability",
        weapon:weapon(f),element:first,target:creature(m.actor ?? m.speakerActor,m.token)};
    }
    if (!["attack-roll","spell-attack-roll"].includes(c.type)) return;
    const f=facts(m), token=find(c.target?.token), actor=token?.actor ?? find(c.target?.actor);
    const spell=f.item?.type==="spell" || origin?.type==="spell";
    // Trip, Grapple and other skill attacks have no weapon swing of their own.
    if (!spell && c.action && c.action!=="strike") return;
    // One roll for each target of the same attack arrives almost at once. Separate attacks take longer.
    const mine=mineOf(f.item?.name), again=!!key && !firstCheck("attack "+key,1500);
    return {kind:spell ? "spell-attack" : "strike",mine,...(spell ? impactDeed : strikeDeed)(m.actor ?? m.speakerActor,f),quiet:again || !!mine && spell && played(key),outcome:c.outcome,weapon:spell ? undefined : weapon(f),
      types:f.types,traits:f.traits,damaging:spell ? f.damaging || f.types.length>0 : true,
      target:creature(actor?.actor ?? actor,token)};
  }
  // A spell that already played your sound when it was cast is not heard again with its attack or saves, however late they come.
  // Casting it again posts a new cast, and that one plays.
  const played=(key,within=Infinity)=>!!key && heard.has("mine "+key) && Date.now()-heard.get("mine "+key)<within;
  // PF2e Automatic Spell Resolution rolls on its own card instead of posting a chat roll for each target.
  const CARD="pf2e-automatic-resolution", done=new Set(), heardResults=new Map();
  const castOf=(m,state)=>JSON.stringify([state.castId ?? m.id]);
  function readCard(m){
    const card=m.flags?.[CARD], basic=card?.basicSaveState, direct=card?.immediateCast, found=[];
    const state=basic ?? direct;
    // Hone Spell also posts a normal roll, and that one plays.
    if (!Array.isArray(state?.targets) || state.gmOnly || state.blind || state.shapeHone) return found;
    // A result sounds when it changes, also when it changes back, and never twice in a row. The spell does not sound again.
    const cast=state.castId ?? m.id;
    const results=basic ? t=>[[t.degree,state.saveStatistic==="spell-attack"],[t.secondary?.degree,false]] :
      t=>[[t.attack?.degree,true],[t.save?.degree,false]];
    for (const t of state.targets) {
      if (!t || t.excluded || t.mode==="unaffected" || t.mode==="object") continue;
      results(t).forEach(([outcome,attack],stage)=>{
        const id=JSON.stringify([cast,t.id ?? t.tokenUuid ?? t.actorUuid,stage]);
        if (!outcome || heardResults.get(id)===outcome) return;
        heardResults.set(id,outcome);
        found.push({t,outcome,attack});
      });
    }
    return found.map(({t,outcome,attack})=>{
      const f=facts({flags:{pf2e:{}},item:find(state.sourceItemUuid)}), token=find(t.tokenUuid);
      const effect=castOf(m,state), mine=mineOf(f.item?.name), first=!done.has(effect) && !(mine && played(state.sourceItemUuid,60000));
      done.add(effect);
      return {kind:attack ? "spell-attack" : "save",...impactDeed(f.item?.actor ?? m.actor,f),mine,outcome,types:f.types,traits:f.traits,
        damaging:f.known ? f.types.length>0 : null,element:first,quiet:!first,
        target:creature(token?.actor ?? find(t.actorUuid),token)};
    });
  }
  async function onCard(m){
    try {
      if (publicMessage(m)) for (const event of readCard(m)) await send(event);
    } catch(error) {console.warn("Quill sounds skipped a card",error);}
  }
  async function onMessage(m){
    const card=m.flags?.[CARD], state=card?.basicSaveState ?? card?.immediateCast;
    // A card for the GM alone stays silent, also when the message around it is public.
    if (state?.gmOnly || state?.blind) return;
    // A resolution card may also carry normal PF2e roll metadata. Only one path owns it.
    if (Array.isArray(state?.targets) && !state.shapeHone) {
      // Your own sound for a spell plays as it is cast, before anyone has rolled.
      try {
        const event=publicMessage(m) && !m.rolls?.length && mineOf(m.item?.name) && read(m);
        // The card remembers its own cast, because its results can come minutes later.
        if (event?.kind==="cast") {done.add(castOf(m,state));await send(event);}
      } catch(error) {console.warn("Quill sounds skipped a message",error);}
      return onCard(m);
    }
    try {
      if (!publicMessage(m)) return;
      const event=read(m);
      if (!event) return;
      // Let the 3D dice land first, but never wait forever for them.
      if (m.rolls?.length && game.dice3d?.waitFor3DAnimationByMessageID)
        await Promise.race([game.dice3d.waitFor3DAnimationByMessageID(m.id),new Promise(done=>setTimeout(done,8000))]);
      await send(event);
    } catch(error) {console.warn("Quill sounds skipped a message",error);}
  }
  // Scenes. Quill tells the names of its places and moods. Each scene can name one of them, or leave the choice to its own name.
  // The scene keeps that in a flag: "" is automatic, "*keep" changes nothing, "*silence" stops, and anything else is a name.
  let quill=null, last={}, waiting;
  function meet(reply){
    if (!reply?.id) return;
    if (typeof reply.recording==="number") window.quillLogger?.recording?.(reply.recording);
    // Most answers are short: Quill is still there, and whether it records.
    if (!reply.places && !reply.abilities) return;
    try {localStorage.setItem("quill-names",JSON.stringify(reply));} catch {}
    if (reply.id===quill?.id) {quill=reply;return;}
    // Quill was started again, so it does not know the scene yet.
    quill=reply;last={};
    check();
  }
  const plain=text=>String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g,"").split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean).map(w=>w.length>3 ? w.replace(/(?<=[^aeiou])ies$/,"y").replace(/(?<=ch|sh|x|ss|o)es$/,"").replace(/(?<=[^su])s$/,"") : w);
  // "forest night / dark wood" fits a scene when all words of one wording are in its name. More words fit better.
  function match(names,said,titles=true){
    let best="", most=0;
    for (const [name,wordings] of Object.entries(names ?? {})) for (const wording of [...(titles ? [name] : []),...String(wordings).split("/")]) {
      const need=plain(wording);
      if (need.length>most && need.every(w=>said.has(w))) {best=name;most=need.length;}
    }
    return best;
  }
  function guess(scene,names){
    const said=new Set(plain(scene.name));
    if ((scene.environment?.darknessLevel ?? scene.darkness ?? 0)>=0.5) said.add("night");
    const weather={rain:["rain"],rainStorm:["rain","storm"],snow:["snow"],blizzard:["blizzard"]}[scene.weather] ?? [];
    return match(names,said) || match(names,new Set(weather));
  }
  const settings=scene=>scene?.flags?.world?.quill ?? {};
  const fighting=scene=>[...(game.combats ?? [])].some(c=>c.started && (!c.scene || c.scene===scene || c.scene.id===scene.id));
  function wanted(scene){
    const set=settings(scene), pick=(choice,automatic)=>choice==="*keep" ? undefined : choice==="*silence" ? "" : choice || automatic();
    const place=pick(set.place,()=>guess(scene,quill.places) || undefined);
    const fight=!!set.combat && fighting(scene);
    // A mood that came from a scene or a fight ends with it. A mood that you started by hand in Quill stays.
    const over=last.mood ? "" : undefined;
    let mood=pick(fight ? set.combat : set.mood,()=>guess(scene,quill.moods) || over);
    if (last.fight && !fight) mood??=over;
    return {place,mood,fight};
  }
  function check(){
    clearTimeout(waiting);
    // One change of scene arrives as several updates.
    waiting=setTimeout(()=>{
      const scene=game.scenes?.active;
      if (!hooks || !quill || !scene) return;
      const now=wanted(scene), news={kind:"scene"};
      const moved=last.scene!==scene.id;
      for (const slot of ["place","mood"]) if (now[slot]!==undefined && (moved || now[slot]!==last[slot])) news[slot]=now[slot];
      last={scene:scene.id,place:now.place ?? last.place,mood:now.mood ?? last.mood,fight:now.fight};
      if (news.place!==undefined || news.mood!==undefined) send(news);
    },150);
  }
  function onScene(scene,changes){
    if (["active","name","flags","environment","darkness","weather"].some(x=>x in (changes ?? {}))) check();
  }
  // Names from the last time Quill answered, so scenes can be prepared while Quill is closed.
  function names(){
    if (quill) return quill;
    try {return JSON.parse(localStorage.getItem("quill-names")) ?? {};} catch {return {};}
  }
  const add=(parent,tag,text,style="")=>{
    const x=document.createElement(tag);
    if (text) x.textContent=text;
    x.style.cssText=style;
    parent.append(x);
    return x;
  };
  function fill(pick,options,now=""){
    if (now && !options.some(([value])=>value===now)) options.push([now,now+" (not in Quill now)"]);
    for (const [value,text] of options) add(pick,"option",text).value=value;
    pick.value=now;
  }
  function sceneRows(scene){
    const {places,moods}=names(), automatic=found=>"Automatic: "+(guess(scene,found) || "nothing fits this name");
    const list=found=>[["*silence","Silence"],...Object.keys(found ?? {}).map(x=>[x,x])], keep=["*keep","Keep what is playing"];
    return [["place","Place",[["",automatic(places)],keep,...list(places)]],["mood","Mood",[["",automatic(moods)],keep,...list(moods)]],
      ["combat","Mood in combat",[["","No change"],...list(moods)]]];
  }
  let sheet;
  // A small window with choices. PF2e and Foundry change their own windows often, so this one stands alone.
  function ask(title,rows,now,note,save){
    sheet?.remove();
    sheet=add(document.body,"div","","position:fixed;bottom:85px;left:310px;z-index:9999;background:#162335;color:white;padding:12px;border-radius:6px;width:270px;font:14px sans-serif");
    add(sheet,"div",title,"font-weight:bold;margin-bottom:6px");
    const picks=rows.map(([key,label,options])=>{
      const pick=add(add(sheet,"label",label,"display:block;margin-top:6px"),"select","","display:block;width:100%;background:#284765;color:white");
      fill(pick,options,now[key]);
      return [key,pick];
    });
    if (note) add(sheet,"div",note,"margin-top:8px");
    const style="width:auto;display:inline-block;background:#284765;color:white;margin:8px 6px 0 0;padding:3px 10px";
    const yes=add(sheet,"button","Save",style), close=add(sheet,"button","Close",style);
    yes.type=close.type="button";
    close.onclick=()=>{sheet?.remove();sheet=null;};
    yes.onclick=async()=>{
      try {
        await save(Object.fromEntries(picks.map(([key,pick])=>[key,pick.value])));
        close.onclick();
      } catch(error) {console.warn(error);ui.notifications.error("Quill could not save this choice.");}
    };
  }
  function chooseScene(){
    const scene=canvas?.scene ?? game.scenes?.active;
    if (!scene) return ui.notifications.warn("Open a scene first.");
    ask("Sound for "+scene.name,sceneRows(scene),settings(scene),scene.active ? "" : "It starts when you activate this scene.",
      async set=>{await scene.setFlag("world","quill",set);check();});
  }
  // The same choices inside Foundry's own scene settings. Foundry saves them with the scene.
  function onSceneConfig(app,html){
    try {
      const root=html?.querySelector ? html : html?.[0], scene=app.document ?? app.object;
      const anchor=root?.querySelector('[name="name"]')?.closest(".form-group");
      if (!scene || !anchor || root.querySelector(".quill-scene")) return;
      const box=document.createElement("fieldset");
      box.className="quill-scene";
      add(box,"legend","Quill sound");
      for (const [key,label,options] of sceneRows(scene)) {
        const row=add(box,"div");
        row.className="form-group";
        add(row,"label",label);
        const fields=add(row,"div");
        fields.className="form-fields";
        const pick=add(fields,"select");
        pick.name="flags.world.quill."+key;
        fill(pick,options,settings(scene)[key]);
      }
      add(box,"p",names().places ? "Starts when you activate the scene, never when you only view it." : "Open Quill and turn on Foundry sounds once to fill these lists.").className="hint";
      anchor.after(box);
    } catch(error) {console.warn("Quill could not add its scene settings",error);}
  }
  // Your own creature sounds. Quill tells the names of your folders. A folder fits a creature when all of its words are in
  // the creature's name or traits, and you can also choose one by hand.
  const traitsOf=actor=>list(actor.traits).length ? list(actor.traits) : list(actor.system?.traits?.value);
  const from=(...texts)=>new Set(texts.flat().flatMap(plain));
  const bare=found=>Object.fromEntries(found.map(x=>[x,""]));
  function packOf(actor){
    const set=actor?.flags?.world?.quill?.sounds, packs=Object.keys(names().creatures ?? {});
    if (!actor || !packs.length || set==="*normal") return "";
    return packs.includes(set) ? set : match(bare(packs),from(actor.name,traitsOf(actor)));
  }
  // Quill knows many abilities, feats and skill actions by the words in their names, such as breath weapon or demoralize.
  // The same thing done by a dragon, a giant or another known kind of creature comes before that thing from anyone.
  // These broad standalone aliases need a more specific wording in compound names.
  // A creature restriction already supplies context (for example, a horse's kick).
  const standalone=new Set(["read","book","stun","steal","kick","aura"]);
  const QUIET=/\b(sens\w*|sight|vision|darkvision|telepathy|\w*speech|saves?|status|immun\w*|resist\w*|weakness\w*|vulnerab\w*|susceptib\w*|blindness|empathy|lore|void healing|negative healing|swarm mind|slow|armor|camouflage|stride|passage|constant spells|at-will|items?|troop|bound|adaptation|acclimation|evasion|mobility|skill|proficiency|specialization)\b/i;
  // any: this creature just did something, so when no words fit it still answers with its own voice.
  function abilityOf(name,actor,types=[],traits=[],any=false){
    const own=from(name), said=from(name,types,traits), kinds=actor ? from(creature(actor)?.traits ?? []) : new Set();
    const alternatives=words=>String(words ?? "").split("/").map(plain);
    const families=new Set(["animal","beast","humanoid","undead","fiend","elemental"]);
    const glue=new Set(["a","an","the","of","and","to","in","on","with"]);
    const title=plain(name).join(" ");
    const rankOf=who=>Math.max(0,...alternatives(who).map(need=>
      need.length && need.every(w=>kinds.has(w)) ? need.length+(need.some(w=>!families.has(w)) ? 1 : 0) : 0));
    let best="",specific=false,length=0,narrowness=0,exact=false;
    for (const [ability,{names:words,who}] of Object.entries(names().abilities ?? {})) {
      if (ability.startsWith("*")) continue;
      const rank=who ? rankOf(who) : 0;
      if (who && !rank) continue;
      for (const need of alternatives(words)) {
        if (!need.every(w=>said.has(w)) || !need.some(w=>own.has(w) && !glue.has(w))) continue;
        if (!who && need.length===1 && own.size>1 && standalone.has(need[0])) continue;
        // A title may break a tie between valid aliases, but never adds a new trigger.
        const same=plain(ability).join(" ")===title;
        if (specific && !who) continue;
        if (!!who===specific) {
          if (need.length<length) continue;
          if (need.length===length && (rank<narrowness || (rank===narrowness && (exact || !same)))) continue;
        }
        best=ability;specific=!!who;length=need.length;narrowness=rank;exact=same;
      }
    }
    if (best || !any || actor?.type==="character") return best;
    for (const [ability,{names:words,who}] of Object.entries(names().abilities ?? {})) {
      if (words!=="*") continue;
      const rank=rankOf(who);
      if (rank>narrowness) {best=ability;narrowness=rank;}
    }
    return best;
  }
  // The Foundry board in Quill: your own sounds for a spell, ability or item by its name. They come before all others.
  function mineOf(name){
    const board=Object.entries(names().abilities ?? {}).filter(([key])=>key.startsWith("*")).map(([key,x])=>[key,x.names]);
    return name && board.length ? match(Object.fromEntries(board),from(name)) : "";
  }
  // The other folders of a creature are named after what it does. The one with the most fitting words plays.
  // Glue words, such as spell, only count beside a word that says more.
  function deed(actor,said,glue=[]){
    const by=packOf(actor), folders=by ? names().creatures[by] ?? [] : [], all=new Set([...said,...from(glue)]);
    // Big creatures sound deeper than small ones.
    const size=actor?.size ?? actor?.system?.traits?.size?.value ?? "med";
    return {by,size,act:match(bare(folders.filter(x=>plain(x).some(w=>said.has(w)))),all)};
  }
  // Teeth, claws and tails have sounds of their own. Weapons keep theirs.
  const strikeDeed=(actor,f)=>({ability:["natural","unarmed"].includes(weapon(f)) || (weapon(f)==="thrown" && f.item?.type!=="weapon") ? abilityOf(f.item?.name ?? "",actor) : "",...deed(actor,from("attack strike",weapon(f),weapon(f)==="bow" || weapon(f)==="gun" ? "ranged" : "",
    weapon(f)==="natural" || weapon(f)==="unarmed" ? "melee" : "",f.item?.name,f.types,f.traits))});
  const castDeed=(actor,tradition)=>deed(actor,from("spell cast magic",tradition));
  const impactDeed=(actor,f,tradition)=>{
    const {by,act,size}=deed(actor,from(f.item?.name,f.types,f.traits.filter(x=>x!==tradition)),["spell magic ability",tradition ?? ""]);
    const ability=f.item?.type!=="spell" && !f.saved?.some(o=>/^(origin:)?item:type:spell$/.test(o)) ? abilityOf(f.item?.name ?? "",actor,f.types,f.traits,!!f.item && f.item.type!=="weapon") : "";
    return {by,impact:act,ability,size};
  };
  function chooseCreature(){
    const selected=canvas?.tokens?.controlled?.[0]?.actor;
    // Copies of one creature share its choice.
    const actor=selected && (game.actors?.get(selected.id) ?? selected);
    if (!actor) return ui.notifications.warn("Select a token first.");
    const packs=Object.keys(names().creatures ?? {}), set=actor.flags?.world?.quill?.sounds ?? "";
    ask("Sounds of "+actor.name,[["sounds","Creature sounds",[["","Automatic"],["*normal","Quill's own sounds"],...packs.map(x=>[x,x])]]],{sounds:set},
      packs.length ? "" : "You have no creature folders yet. Make one in Quill with New creature.",set=>actor.setFlag("world","quill",set));
  }
  // Results already on older cards were heard before, or belong to an earlier session.
  for (const m of game.messages ?? []) {try {readCard(m);} catch {}}
  heard.clear();
  const sounds=window.quillSounds={version:3,chooseScene,chooseCreature,
    // For your own macros and region behaviors, such as quillSounds.play({place:"Cave",mood:"Dread"}). An empty name stops one.
    play({place,mood}={}){return send({kind:"scene",place,mood});},
    get state(){return !hooks ? "off" : connected ? "connected" : "waiting for Quill";},
    start(){
      if (hooks) return;
      hooks=[["createChatMessage",onMessage],["updateChatMessage",onCard],["updateScene",onScene],["renderSceneConfig",onSceneConfig],
        ["updateCombat",check],["deleteCombat",check]].map(([name,fn])=>[name,Hooks.on(name,fn)]);
      let beat=0;
      pulse=setInterval(()=>send({kind:"hello",...(++beat%4 && quill ? {id:quill.id} : {})}),5000);
      send({kind:"hello"});
    },
    stop(){
      for (const [name,id] of hooks ?? []) Hooks.off(name,id);
      clearInterval(pulse);
      clearTimeout(waiting);
      sheet?.remove();
      hooks=quill=sheet=null;last={};connected=false;warned="";
    }};
  sounds.start();
})();
};
const startLogger=()=>{
// Quill Logger 0.5 — paste the entire file into a private Foundry Script macro.
(() => {
  if (!game.user.isGM || game.system.id !== "pf2e")
    return ui.notifications.warn("Quill requires a GM in a PF2e world.");
  const key = ["quill-auto-v1",game.world.id,game.user.id].join(".");
  if (window.quillLogger) {
    if(window.quillLogger.version!=="0.5")return ui.notifications.warn("Another Quill logger is open. Export it and reload this tab before using 0.5.");
    return window.quillLogger.show();
  }
  const types = new Set(["start","stop","sync","resume","roll","combat-created",
    "turn-update","combat-deleted","character-update","skipped","move","card","damage-applied","damage-reverted"]);
  const version="0.5";
  // Only opaque aliases reach storage. A new segment cannot link to an earlier one.
  const aliases=new Map();
  let segment=0;
  function beginSegment(){
    segment=1+data.events.filter(e=>e.type==="start" || e.type==="resume").length;
    aliases.clear();
  }
  function ref(kind,key){
    if (typeof key!=="string" || !key.trim()) return undefined;
    if (!aliases.has(kind)) aliases.set(kind,new Map());
    const map=aliases.get(kind);
    if (!map.has(key)) map.set(key,segment+"."+kind+(map.size+1));
    return map.get(key);
  }
  function validDraft(d) {
    return d?.schema===1 && Number.isSafeInteger(d.startMs) && d.startMs>0 &&
      Array.isArray(d.events) && d.events[0]?.type==="start" &&
      d.events.every(e=>types.has(e?.type) && Number.isSafeInteger(e.ms) &&
        typeof e.utc==="string" && Date.parse(e.utc)===d.startMs+e.ms);
  }
  let origin, previous, downloadStatus="";
  let data, saved, running = false, failed = false, conflict = false;
  try {
    previous=localStorage.getItem(key+".previous");
    saved=localStorage.getItem(key);
    if (saved!==null) {
      data=JSON.parse(saved);
      if (!validDraft(data)) throw new Error("Unknown format");
    }
  }
  catch { return ui.notifications.error("Cannot read this Quill draft. Storage left untouched. Check browser storage and logger version."); }
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;bottom:85px;left:12px;z-index:9999;background:#162335;color:white;padding:9px;border-radius:6px;max-width:280px;font:14px sans-serif";
  panel.className="quill-panel";
  document.body.append(panel);
  const status = document.createElement("div");
  panel.append(status);
  const summary = document.createElement("div");
  panel.append(summary);
  // Quill says when a recording runs, so nobody forgets the log that belongs to it.
  const reminder=document.createElement("div");
  reminder.style.cssText="display:none;background:#8a4b08;padding:6px;border-radius:4px;margin:4px 0;font-weight:bold";
  panel.append(reminder);
  let recordingSince=0;
  function reminderText(){
    if (!recordingSince) return "";
    if (running) return data.startMs<recordingSince ? "This log started before the recording, so they cannot be matched. Press Stop, then Start." : "";
    return data?.startMs>=recordingSince ? "" : "Quill is recording. Press Start here, so the rolls are matched to the audio.";
  }
  const controls = {};
  let expanded=false;
  function checkDraft() {
    if (localStorage.getItem(key)!==saved) {
      if (!conflict) ui.notifications.error("Quill draft changed elsewhere. Export this copy before reloading.");
      conflict=true;
      running=false;
      refresh();
      return false;
    }
    return !conflict;
  }
  function button(name,fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.style.cssText = "width:auto;display:inline-block;background:#284765;color:white;margin:3px;padding:3px 6px";
    b.onclick = fn;
    panel.append(b);
    controls[name] = b;
  }
  function refresh() {
    const due=reminderText();
    reminder.textContent=due;
    reminder.style.display=due?"block":"none";
    const sounds=window.quillSounds;
    controls.Sounds.style.display=sounds?"inline-block":"none";
    for(const name of ["Scene sound","Creature sound"])controls[name].style.display=sounds?.chooseScene?"inline-block":"none";
    if(sounds){
      sounds.changed=refresh;
      controls.Sounds.textContent="Sounds: "+sounds.state;
      controls.Sounds.title=sounds.state==="off"?"Turn Quill's sounds on":"Turn Quill's sounds off";
    }
    status.textContent = "Quill • " + (running ? "Logging" : data ? "Stopped" : "Ready") +
      " • " + (data?.events.length || 0) + (failed ? " • UNSAVED" : "");
    if (conflict) status.textContent+=" • CONFLICT";
    controls.Start.disabled = running || failed || conflict || !!(data && data.events.at(-1).type!=="stop");
    controls.Previous.disabled = !previous;
    if(downloadStatus) status.textContent+=" • "+downloadStatus;
    controls.Resume.disabled = !data || running || conflict;
    summary.textContent=running?"Press Stop here before you stop the recording. The log is then matched by itself, without Sync.":
      "Start only after everyone agrees to local logging of names, rolls, cards, movement and resources.";
    if (!running && data) {
      const count=(type,field)=>data.events.filter(e=>e.type===type &&
        (!field || Number.isFinite(e[field]))).length;
      summary.textContent="Start a new log only with everyone’s agreement. "+[
        "Foundry "+data.core+" • PF2e "+data.pf2e,
        "Roll messages "+count("roll")+" (rerolls "+data.events.filter(e=>e.type==="roll" && e.reroll===true).length+")",
        "Cards "+count("card")+" • Move legs "+count("move"),
        "Damage applications "+count("damage-applied")+" • Reverts "+count("damage-reverted"),
        "Sync "+count("sync")+" • Skipped "+count("skipped"),
        "Combat "+count("combat-created")+" created, "+count("turn-update")+" updates, "+count("combat-deleted")+" deleted",
        "Temp HP "+count("character-update","tempHp"),
        "HP "+count("character-update","hp")+" • Hero Points "+count("character-update","heroPoints")
      ].join(" | ");
    }
    controls.Start.style.display=running?"none":"inline-block";
    controls.Stop.style.display=running?"inline-block":"none";
    for(const name of ["Sync","Export","Clear","Resume","Previous"])
      controls[name].style.display=expanded||failed||conflict||(!running && controls.Start.disabled)?"inline-block":"none";
    controls.Stop.disabled = controls.Sync.disabled = !running;
    controls.Export.disabled = !data;
    controls.Clear.disabled = running || !data || conflict;
  }
  function log(type, details={}, scene) {
    if (!running || !game.user.isGM) return;
    const now = Date.now();
    if(origin!=null)data.clockErrorMs=Math.max(data.clockErrorMs,Math.round(Math.abs(now-data.startMs-(performance.now()-origin))));
    const active=game.combat;
    const context=active?.started && (!scene || !active.scene || active.scene.uuid===scene.uuid)
      ? {combat:active.id,round:active.round,turn:active.turn} : {};
    data.events.push({type,...context,utc:new Date(now).toISOString(),ms:now-data.startMs,...details});
    try {
      if (!checkDraft()) return;
      const next=JSON.stringify(data);
      localStorage.setItem(key,next);
      saved=next;
      failed=false;
    }
    catch {
      if (!failed) ui.notifications.error("Quill storage full or unavailable. Export before reloading.");
      failed=true;
    }
    refresh();
  }
  button("Start",()=>{
    if(!game.user.isGM || controls.Start.disabled || !checkDraft())return;
    if(data){
      try{
        if(localStorage.getItem(key+".previous")!==previous)throw Error();
        localStorage.setItem(key+".previous",saved);
        previous=saved;
      }catch{return ui.notifications.error("Could not preserve the stopped log. Export it before clearing.");}
    }
    downloadStatus="";
    origin=performance.now();
    data={schema:1,logger:version,autoPair:true,clockErrorMs:0,core:game.version,pf2e:game.system.version,startMs:Date.now(),events:[]};
    beginSegment();
    running=true;
    log("start");
  });
  button("Sync",()=>log("sync"));
  button("Stop",()=>{
    if(!running)return;
    log("stop"); running=false;
    if(!conflict)download(data);
    refresh();
  });
  button("Resume",()=>{
    if (!data || running || conflict) return;
    if (data.core!==game.version || data.pf2e!==game.system.version)
      return ui.notifications.warn("Foundry or PF2e changed. Export the old draft before starting a new one.");
    beginSegment();
    running=true;
    origin=null;data.autoPair=false;downloadStatus="";
    log("resume",{logger:version});
  });
  function download(copy){
    if(!game.user.isGM || !validDraft(copy))return;
    try{
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([JSON.stringify(copy,null,2)],{type:"application/json"}));
      a.download="Quill-"+copy.startMs+"-"+copy.events.length+".json";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      downloadStatus="Download requested";
    }catch{downloadStatus="Download failed • retry Export";}
    refresh();
  }
  button("Export",()=>download(data));
  button("Previous",()=>{if(previous)download(JSON.parse(previous));});
  button("Clear",()=>{
    if (running || !confirm("Delete this local draft? Check your exported JSON first.")) return;
    try {
      if (!checkDraft()) return;
      localStorage.removeItem(key);
      saved=null;
    } catch { return ui.notifications.error("Clear failed. Your draft is still open."); }
    aliases.clear();
    data=null;failed=false;downloadStatus="";refresh();
  });
  button("Sounds",()=>{
    const sounds=window.quillSounds;
    if(sounds.state==="off")sounds.start();else sounds.stop();
    refresh();
  });
  button("Scene sound",()=>window.quillSounds?.chooseScene());
  button("Creature sound",()=>window.quillSounds?.chooseCreature());
  button("More",()=>{expanded=!expanded;refresh();});
  button("Hide",()=>{panel.hidden=true;panel.style.display="none";});
  window.quillLogger={version,refresh,show(){panel.hidden=false;panel.style.display="block";refresh();},
    recording(since){
      if (since===recordingSince) return;
      recordingSince=since;
      if (!reminderText()) return refresh();
      window.quillLogger.show();
      ui.notifications.warn(reminderText());
    }};
  refresh();
  function listen(name,fn){
    Hooks.on(name,(...args)=>{
      if (!running || !game.user.isGM) return;
      try { fn(...args); }
      catch(error){console.warn("Quill skipped "+name,error);log("skipped",{hook:name});}
    });
  }
  const label=value=>typeof value==="string" ? value : null;
  // PF2e supplies a formatted chat/action/header.hbs title for skill actions.
  // Read only the known text slots. Never insert message HTML into the page.
  function actionHeading(value){
    const title=label(value)?.trim();
    if (!title || !/^<h4\s+class=["']action["']\s*>/i.test(title)) return;
    const name=title.match(/^<h4[^>]*>\s*<strong>([^<>]+)<\/strong>/i)?.[1];
    if (!name) return;
    const text=s=>s?.replace(/\s+/g," ").trim().replace(/&#(?:39|x27);|&apos;/gi,"'")
      .replace(/&quot;/gi,'"').replace(/&amp;/gi,"&");
    const subtitle=title.match(/<span class=["']subtitle degree-of-success["']>\s*\(\s*<span(?: class=["'][\w-]+["'])?>([^<>]+)<\/span>/i)?.[1];
    const glyph=title.match(/<span class=["']action-glyph["']>\s*([123RF])\s*<\/span>/i)?.[1];
    return {actionName:text(name),checkLabel:text(subtitle),actionGlyph:glyph};
  }
  function skillRoller(m,c){
    if (c?.type!=="skill-check" || !c.actor) return {};
    const actor=m.speakerActor, token=m.token;
    if (actor?.id!==c.actor) return {};
    return {rollerActor:ref("actor",actor.uuid),
      rollerToken:c.token && token?.id===c.token && token.actor?.uuid===actor.uuid
        ? ref("token",token.uuid) : undefined};
  }
  function publicMessage(m){
    return !m.blind && !m.whisper?.length && m.isContentVisible!==false &&
      !["gm","blind","self"].includes(m.flags?.pf2e?.context?.messageMode);
  }
  function attribution(m,flags,item){
    const c=flags.context, origin=flags.origin;
    const rank=origin?.castRank;
    return {
      message:ref("message",m.id),author:ref("user",m.author?.id),
      originActor:ref("actor",c?.origin?.actor ?? origin?.actor),
      originToken:ref("token",c?.origin?.token),
      targetActor:ref("actor",c?.target?.actor),
      targetToken:ref("token",c?.target?.token),
      item:ref("item",origin?.uuid ?? item?.uuid),
      itemLabel:item?.isIdentified===false ? undefined : label(item?.name)?.trim() || undefined,
      rank:Number.isInteger(rank) ? rank : undefined
    };
  }
  listen("createChatMessage",m=>{
    if (!publicMessage(m)) return;
    const flags=m.flags?.pf2e ?? {}, c=flags.context, origin=flags.origin;
    // Never resolve an application source, even if the application itself is public.
    if (c?.type==="damage-taken" || flags.appliedDamage) return recordApplication(m);
    if (!m.rolls?.length) {
      const spell=c?.type==="spell-cast" || (!c && origin?.type==="spell" && flags.casting);
      const item=m.item, cost=item?.actionCost;
      // Many class actions are feats. A feat without an action cost is only a description.
      const action=!c && origin?.uuid && (origin.type==="action" || (origin.type==="feat" && cost));
      if (!spell && !action) return;
      // PF2e adds this option only when a spell is cast, not when its card is just posted.
      const cast=spell && Array.isArray(origin?.rollOptions)
        ? origin.rollOptions.includes("origin:action:slug:cast-a-spell") : undefined;
      const actionCost=item?.isIdentified!==false && ["action","reaction","free"].includes(cost?.type)
        ? {type:cost.type,value:Number.isFinite(cost.value)?cost.value:undefined} : undefined;
      return log("card",{...attribution(m,flags,item),cardKind:spell?"spell":"action",cast,actionCost});
    }
    const item=m.item, info=attribution(m,flags,item);
    const title=label(c?.title)?.trim();
    const heading=item?.isIdentified===false ? undefined : actionHeading(title);
    const check=item?.isIdentified===false ? null :
      heading?.actionName || (title && !title.includes("<") ? title : null) ||
      info.itemLabel || label(c?.statistic)?.trim() || null;
    log("roll",{...info,...heading,...skillRoller(m,c),speaker:label(m.speaker?.alias),kind:label(c?.type),
      check,outcome:label(c?.outcome),reroll:c?.isReroll===true,
      rolls:m.rolls.map(r=>({formula:label(r.formula)?.replace(/\[[^\]]*\]/g,"") ?? null,total:Number.isFinite(r.total)?r.total:null}))});
  });
  function combat(type,c){
    log(type,{combat:c.id,round:c.round,turn:c.turn,combatant:c.combatant?.name ?? null});
  }
  const scalars=(source,keys)=>Object.fromEntries(keys.map(k=>[k,source?.[k]])
    .filter(([,v])=>typeof v==="string" || typeof v==="boolean" || Number.isFinite(v)));
  // Coordinates are the token's top-left corner in scene pixels. Elevation is in scene units.
  listen("moveToken",(token,movement,operation,user)=>{
    if (token.hidden) return;
    const start=movement.origin, end=movement.destination, same=k=>start?.[k]===end?.[k];
    // Resizing a token in place also fires moveToken, sometimes with a nonzero distance.
    if (["x","y","elevation"].every(same) && !["width","height","depth"].every(same)) return;
    const scene=token.parent, points=movement.passed?.waypoints ?? [];
    const mixed=new Set(points.map(p=>p.action)).size>1;
    const details={scene:ref("scene",scene?.uuid),token:ref("token",token.uuid),
      actor:ref("actor",token.actor?.uuid),user:ref("user",user?.id),
      // A drag with waypoints fires once per leg. Each leg names the one before it.
      movement:ref("movement",movement.id),continues:ref("movement",movement.chain?.at(-1)),
      from:scalars(start,["x","y","elevation"]),
      to:scalars(end,["x","y","elevation"]),
      ...(points.length ? {path:points.map(p=>scalars(p,["x","y","elevation","explicit","intermediate",
        ...(mixed ? ["action"] : [])]))} : {}),
      ...scalars({gridSize:scene?.grid?.size,gridDistance:scene?.grid?.distance,
        units:scene?.grid?.units,gridType:scene?.grid?.type},["gridSize","gridDistance","units","gridType"]),
      ...scalars(movement.passed,["distance","spaces"]),
      ...(mixed ? {} : scalars(points[0],["action"])),
      ...scalars(movement,["method","recorded","constrained"])};
    log("move",details,scene);
  });
  // Never add a source here. Privately rolled damage also creates a public damage-taken message.
  function recordApplication(m) {
    const applied=m.flags?.pf2e?.appliedDamage;
    if (!applied || applied.isHealing || !Array.isArray(applied.updates) ||
        !label(applied.uuid)?.trim() || !label(m.id)?.trim()) return;
    const delta=path=>{ // PF2e stores old minus new.
      const value=applied.updates.find(u=>u?.path===path)?.value;
      return Number.isFinite(value) && value>0 ? -value : undefined;
    };
    const hpDelta=delta("system.attributes.hp.value"), tempHpDelta=delta("system.attributes.hp.temp");
    if (hpDelta===undefined && tempHpDelta===undefined) return;
    log("damage-applied",{message:ref("message",m.id),targetActor:ref("actor",applied.uuid),
      ...scalars({hpDelta,tempHpDelta},["hpDelta","tempHpDelta"])});
  }
  listen("updateChatMessage",(m,delta)=>{
    const reverted=delta.flags?.pf2e?.appliedDamage?.isReverted ??
      delta["flags.pf2e.appliedDamage.isReverted"];
    if (reverted!==true || !publicMessage(m)) return;
    const message=ref("message",m.id);
    if (message && data.events.some(e=>e.type==="damage-applied" && e.message===message) &&
        !data.events.some(e=>e.type==="damage-reverted" && e.message===message))
      log("damage-reverted",{message});
  });
  listen("createCombat",c=>combat("combat-created",c));
  listen("updateCombat",(c,delta)=>{
    if ("round" in delta || "turn" in delta) combat("turn-update",c);
  });
  listen("deleteCombat",c=>combat("combat-deleted",c));
  listen("updateActor",(actor,delta,options={})=>{
    if(actor.type!=="character") return;
    const s=delta.system;
    const hp=s?.attributes?.hp?.value ?? delta["system.attributes.hp.value"];
    const hero=s?.resources?.heroPoints?.value ?? delta["system.resources.heroPoints.value"];
    const temp=s?.attributes?.hp?.temp ?? delta["system.attributes.hp.temp"];
    const changes={};
    if (Number.isFinite(hp)) changes.hp=hp;
    if (Number.isFinite(temp)) changes.tempHp=temp;
    if (Number.isFinite(hero)) changes.heroPoints=hero;
    const changeKind=options.damageUndo ? "undo" :
      // PF2e also sets damageTaken on manual PC edits. Only real applications carry finePowder.
      typeof options.finePowder==="boolean" ? "application" : "unknown";
    if (Object.keys(changes).length)
      log("character-update",{actor:ref("actor",actor.uuid),name:actor.name,changeKind,...changes});
  });
})();
};
Hooks.once("ready",()=>{
  if (!game.user.isGM || game.system.id!=="pf2e") return;
  window.quillModule=true;
  const key=()=>String(game.settings.get(ID,"key") ?? "").trim();
  const panel=on=>{
    try {
      startLogger();
      if (!on) document.querySelector(".quill-panel")?.style.setProperty("display","none");
    } catch(error) {console.error("Quill logger did not start",error);}
  };
  // The key stays in this browser. Players never receive it.
  game.settings.register(ID,"key",{name:"Pairing key",hint:"In Quill, open Audio, press Copy pairing key and paste it here once. It stays in this browser.",
    scope:"client",config:true,type:String,default:"",onChange:()=>connect()});
  game.settings.register(ID,"panel",{name:"Show the Quill panel",hint:"It holds the recording log and the buttons for scene and creature sounds.",
    scope:"client",config:true,type:Boolean,default:true,onChange:on=>panel(on)});
  function connect(){
    window.quillSounds?.stop();
    delete window.quillSounds;
    window.quillLogger?.refresh?.();
    if (!/^[\w-]{32,80}$/.test(key())) return ui.notifications.info("Project Quill needs its pairing key once. In Quill, open Audio and press Copy pairing key, then paste it in the module settings.");
    try {startSounds(key());window.quillLogger?.refresh?.();} catch(error) {console.error("Quill sounds did not start",error);}
  }
  connect();
  panel(game.settings.get(ID,"panel"));
});
