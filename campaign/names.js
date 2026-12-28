'use strict';
// Silly random names, built the way loot games name rare items: a grim word + a thing, or a thing + a grand title.
// Every list mixes with every other one, so keep the words clean and never use real people, brands or schools.
const Names = (() => {
  const L = {
    grim: ['Doom', 'Dread', 'Grim', 'Rage', 'Gloom', 'Havoc', 'Corpse', 'Plague', 'Vengeance', 'Mildly Cursed', 'Eternal', 'Forbidden', 'Unwashed', 'Overdue', 'Soggy', 'Feral', 'Caffeinated', 'Reheated', 'Unlicensed', 'Moist', 'Emotional', 'Suspicious', 'Expired', 'Screaming', 'Budget'],
    thing: ['Sock', 'Noodle', 'Burrito', 'Dart', 'Waffle', 'Kneepad', 'Backpack', 'Syllabus', 'Hoodie', 'Meatball', 'Flip-Flop', 'Lanyard', 'Hash Brown', 'Bandana', 'Pudding', 'Raccoon', 'Goose', 'Ramen', 'Foam', 'Shoelace', 'Pickle', 'Nacho', 'Fanny Pack', 'Snack'],
    gang: ['Brigade', 'Syndicate', 'Coven', 'Collective', 'Goblins', 'Enjoyers', 'Battalion', 'Cartel', 'Support Group', 'Book Club', 'Warband', 'Committee', 'Legion', 'Dads', 'Interns', 'Cult', 'Task Force', 'Union Local 13', 'Survivors', 'Stragglers'],
    verb: ['Grinder', 'Bane', 'Weaver', 'Reaver', 'Whisperer', 'Hoarder', 'Sniffer', 'Wrangler', 'Smuggler', 'Slinger', 'Botherer', 'Inspector', 'Apologist', 'Denier'],
    of: ['of the Lost Dart', 'of Tactical Napping', 'of Poor Cardio', 'of the Eighth Snack', 'of Mild Peril', 'of Unpaid Parking', 'of the Broken Sandal', 'of Regrettable Chili', 'of Group Projects', 'of the 8 AM Class', 'of Questionable Aim', 'of Loud Zippers', 'of the Damp Sock'],
    nick: ['Waffles', 'Biscuit', 'Nacho', 'Pudding', 'Moose', 'Static', 'Yeti', 'Tater', 'Pogo', 'Noodle', 'Gravy', 'Dingus', 'Beans', 'Captain Clogs', 'Big Sock', 'Tiny Steve', 'Sir Trips', 'Lunchbox', 'Duct Tape', 'Snacks', 'Zipper', 'Kevin?', 'Not Kevin', 'Cardio', 'Meatball', 'Mothman', 'Jorts', 'Spork', 'Goose', 'Pickles', 'Wheezy', 'Shins', 'Turbo', 'Naptime', 'Extra Dave', 'Crumbs', 'Bucket', 'Zoomies', 'Oopsie', 'Fern'],
    fallen: ['the Untied', 'the Winded', 'Who Looked Back', 'the Snack-Seeker', 'Out of Darts', 'the Formerly Brave', 'the Moist', 'Who Tripped', 'of Poor Cardio', 'the Overconfident', 'Who Had a Plan', 'the Unhydrated', 'Eater of Leftovers', 'the Very Sorry', 'the Double-Knotted', 'Who Stopped to Text'],
  };
  const one = (k) => L[k][Math.floor(Math.random() * L[k].length)], fresh = (make, used, ok) => { let n; for (let i = 0; i < 60; i++) { n = make(); if (!used.has(n) && (!ok || ok(n))) break; } used.add(n); return n; };
  const squad = (used) => fresh(() => { const r = Math.random(); return r < 0.45 ? one('grim') + ' ' + one('thing') + ' ' + one('gang') : r < 0.75 ? one('thing') + ' ' + one('verb') + 's' : one('gang') + ' ' + one('of'); }, used || new Set(), (n) => n.length <= 22 && ![...(used || [])].some((o) => o !== n && (o.split(' ').pop() === n.split(' ').pop() || o.split(' ')[0] === n.split(' ')[0])));
  const person = (used) => fresh(() => one('nick'), used || new Set());
  const turned = (name) => name + ' ' + one('fallen');
  const count = () => ({ squads: L.grim.length * L.thing.length * L.gang.length + L.thing.length * L.verb.length + L.gang.length * L.of.length });
  return { squad, person, turned, count, L };
})();
