'use strict';
// What is said in the briefings of missions 0, 3, 4 and 5, and the squad cards. Same shape as DECK and READY in app.js.
// One entry per tap: [slide, camera, line, ...]
const DECKS = (() => {
  const HALL = 'Lecture hall 101', ROOM = 'Banquet room B', mod = (place, steps, hands) => ({ who: 'Head mod', face: 'engineer', place: [HALL, place], steps, hands }), dean = (place, steps, hands, who, face) => ({ who: who || 'The Dean', face: face || 'dean', place: [ROOM, place], steps, hands });
  const US = [['survivor', 'You'], ['ninja', 'Tess'], ['sniper', 'Moss'], ['engineer', 'Dee'], ['ofd', 'Ollie']], ZS = (a) => [['basic0', 'You'], ['fast', 'Kevin'], a || ['shield', 'Doris'], ['dean', 'The Dean'], ['basic2', 'Marge']];
  const deck = {
    0: {
      humans: mod('Friday, 8:50 PM. Orientation', [
        ['n0welcome', 'faces', 'Hello, new people! Find a seat. Not that one. That one is wet.'],
        ['n0welcome', 'hero', 'My name is Dee and I am your head mod. That means I have the clicker.'],
        ['n0menu', 'slide', 'You have all had dinner. Lovely. Some of you have had it twice.'],
        ['n0game', 'slide', 'So here is our icebreaker. It was going to be a quiz. Then things happened at the dining hall.'],
        ['n0line', 'slide', 'Stand in the ring and hold it. If too many of them get in, it breaks, and we run to the next one.'],
        ['n0line', 'desk', 'There are three. I drew a fourth, but it was in the lake. We do not have a lake.'],
        ['n0graph', 'slide', 'I will be honest. The science says we lose. I made the graph myself.'],
        ['n0ask', 'faces', 'Tomorrow at breakfast everybody is human again. Any questions?'],
        ['n0ask', 'back', 'Lovely. Doors are that way. Please scream in an orderly fashion.']],
      { n0welcome: 'The toilets are outside. Everything is outside now.', n0menu: 'No, there is no vegetarian option. There is barely a food option.', n0game: 'Yes, you can be both. One after the other.', n0line: 'It is not a real line. It is a ring. We have a budget.', n0graph: 'No, you may not be the green line. Not yet.', n0ask: 'You at the back: why are you green?' }),
      zombies: dean('Behind the kitchen. Very late', [
        ['z0hello', 'faces', 'Shh. Sit. Somebody close the fridge, it is on my side.'],
        ['z0hello', 'desk', 'Do not look at my face. It is a surprise for tomorrow.'],
        ['z0plan', 'slide', 'They are standing in a ring and calling it a line. Go and stand in it too.'],
        ['z0rules', 'slide', 'House rules. Friday is the easy version. You are back on the FIVES.'],
        ['zcount', 'slide', 'That many are left. By midnight I would like that to be a smaller number. Like none.'],
        ['zcount', 'back', 'Off you go. And wipe your mouths. We are not animals.']],
      { z0hello: 'I said no faces. Put it back.', z0plan: 'Yes, you may hum.', z0rules: 'If you can not see the mod, the mod can still see you.', zcount: 'No, you can not order ahead.' }, 'A voice in the dark', 'blur'),
    },
    3: {
      humans: mod('Saturday, 8:40 PM. Mission 3', [
        ['m3dark', 'faces', 'Can everybody hear me? Good. Can anybody SEE me?'],
        ['m3dark', 'hero', 'I am over here. No. Here. That is a coat.'],
        ['m3why', 'slide', 'The professor needs a stove to cook the cure. The stove needs power. The power needs a talking-to.'],
        ['m3gens', 'slide', 'There are three old generators. Start all three and the whole campus lights up.'],
        ['m3how', 'slide', 'Stand in the ring and crank. Once it runs, the light is safe. Zombies will not walk into it. They know what they look like.'],
        ['m3how', 'desk', 'It is noisy, so they will come. All of them. Think of it as an audience.'],
        ['m3sorry', 'slide', 'Also, our guests from this afternoon are human again. They would like to say sorry.'],
        ['count', 'slide', 'The chart glows in the dark. I do not know why. I did not buy that kind.'],
        ['m3ask', 'faces', 'Questions? Say your name first. I can not tell who is groaning.'],
        ['m3ask', 'back', 'Off you go. If you walk into something soft, say excuse me, then run.']],
      { m3dark: 'Somebody has touched my hand. Was that a hand?', m3why: 'No, we can not use your phone. It has nine percent.', m3gens: 'It takes petrol. No, Greg, you can not taste which one it is.', m3how: 'Clockwise. The OTHER clockwise.', m3sorry: 'They bit you? They say it was a high five.', count: 'The pink bit is still Kevin.', m3ask: 'I heard a hand go up. That is a terrible sound.' }),
      zombies: dean('Behind the kitchen. Candles, stolen', [
        ['z3dark', 'faces', 'Is everybody here? Groan once. That was eleven. That was... too many.'],
        ['z3dark', 'desk', 'A round of applause for Facilities, who turned off the campus with their teeth.'],
        ['z3plan', 'slide', 'They want to start three generators. A generator does not start with you standing in it.'],
        ['z3light', 'slide', 'If one does start, there is light. We do not go in the light. We have been over this with the fridge.'],
        ['zrules', 'slide', 'Same rules as always. One dart, out, back on the tens.'],
        ['zmove', 'slide', 'Same tricks. In the dark a lunge is also called "falling".'],
        ['zcount', 'slide', 'That many left. They have torches. It is like a menu that lights up.'],
        ['zcount', 'back', 'Go. Be the dark. Mind the step.']],
      { z3dark: 'That is not your seat, that is Bub.', z3plan: 'An off switch does not need a break, Kevin.', z3light: 'Sunglasses do not help. I tried. They fell in.', zrules: 'If you are not sure what it is, do not put it in your mouth.', zmove: 'The noodle does not glow. Stop shaking it.', zcount: 'You may count them with your fingers. If you still have ten.' }),
    },
    4: {
      humans: mod('Sunday, 9:40 AM. Mission 4', [
        ['m4morning', 'faces', 'Good morning! Some of you look terrible. That is how I know you are human.'],
        ['m4recipe', 'slide', 'The professor worked all night. The cure is nearly done. It needs salt, a spoon, and the recipe.'],
        ['m4recipe', 'desk', 'I asked why we did not write the recipe down. We did. On a napkin. An intern has the napkin.'],
        ['m4map', 'slide', 'Three interns have locked themselves in, behind every chair on campus. Get them out and bring what they have to the lab.'],
        ['m4rules', 'slide', 'Whoever carries the thing has it floating over their head. Do not ask. It is so we can all see it.'],
        ['m4rules', 'desk', 'And it is Sunday, so nobody gets wiped out today. The mods have a whistle and some biscuits.'],
        ['count', 'slide', 'Look at that pie. Do not look for long.'],
        ['m4ask', 'faces', 'Any questions that are not from the soup?'],
        ['m4ask', 'back', 'Lovely. Lift with your knees. Go!']],
      { m4morning: 'There is one granola bar. It is a big one. No it is not.', m4recipe: 'It is a normal spoon. It is just very confident.', m4map: 'Yes, they have names. Pepper, Ladle and Sticky. They chose them.', m4rules: 'If the whistle blows you may also have a biscuit.', count: 'Kevin is having a lie-in.', m4ask: 'The soup asks how long. We do not know, soup.' }),
      zombies: dean('Behind the kitchen. Too early', [
        ['z4welcome', 'faces', 'Morning. No. Do not say it back. It is not a good one.'],
        ['z4why', 'slide', 'They need three little things for the cure. Then I have to go back to answering email.'],
        ['z4plan', 'slide', 'The interns built walls out of chairs. Stand at the chairs. If one gets out, chase the thing over their head.'],
        ['z4plan', 'desk', 'There is also a coffee break. If too few of them are left, a whistle blows and we sit down. I signed something.'],
        ['zrules', 'slide', 'You know the rules. I can see your lips moving. Marge, that is not your lip.'],
        ['zmove', 'slide', 'Pick your trick. Stretch first. Not that far.'],
        ['zcount', 'slide', 'Fresh from bed, all of them. Still warm.'],
        ['zcount', 'back', 'Go and be furniture.']],
      { z4welcome: 'The coffee is from Friday. So are you.', z4why: 'The Dean gets four hundred emails a day. Think of the Dean.', z4plan: 'You may sit on a chair. You may not BE sat on.', zrules: 'Snoring is allowed. Sleep-tagging is not.', zmove: 'Wheezing before the sprint is not the trick.', zcount: 'Nobody is too crunchy. Sit down.' }),
    },
    5: {
      humans: mod('Sunday, 11:40 AM. The final stand', [
        ['m5last', 'faces', 'This is it. The last briefing. I brought a tissue. It is for the projector.'],
        ['m5cure', 'slide', 'The cure is done! It is blue and it hums. We need to get it to town.'],
        ['m5plan', 'slide', 'First, wake the bus driver. He is asleep on a bench by the dining hall. Then run to the bus. It is on the other side of campus. Of course it is.'],
        ['m5hold', 'slide', 'Then it will not start. I know that because it has never started. Hold the ring until it does.'],
        ['m5hold', 'desk', 'If there are too many zombies in the ring, the driver hides. So do not let that happen. He is not a big man but he is very hard to get out.'],
        ['m5thanks', 'slide', 'A few thank-yous. I will be quick. I can hear the door.'],
        ['count', 'slide', 'The last chart. I will miss the chart.'],
        ['m5ask', 'faces', 'You have all been very brave, or very slow to leave. Either way, I am proud.'],
        ['m5ask', 'back', 'Last one out, leave the lights on. They hate that. Go, go, go!']],
      { m5last: 'Yes, you may keep the bandana.', m5cure: 'We tested it on a plant. The plant said thank you.', m5plan: 'No, we can not call him. He is asleep ON the phone.', m5hold: 'Yes, everybody gets a seat. Fewer people, more seats. Let us not think about it.', m5thanks: 'I said thank you to the soup. It nodded.', count: 'Goodbye, Kevin.', m5ask: 'For the last time: put your hand down. Thank you. I will miss that hand.' }),
      zombies: dean('Behind the kitchen. Party hats', [
        ['z5bye', 'faces', 'Quiet, please. It is a sad day. They want to leave, and they are taking the soup.'],
        ['z5plan', 'slide', 'There is one bus. If it does not leave, nobody leaves. That is how buses work.'],
        ['z5plan', 'desk', 'Get in the ring, all of you. The driver scares easily. He has seen Marge.'],
        ['z5prize', 'slide', 'Before you go: awards.'],
        ['zrules', 'slide', 'The rules, one last time. One dart and you are out. Then come back. Always come back.'],
        ['zmove', 'slide', 'Use your best trick today. This is the one they will tell their therapists about.'],
        ['zcount', 'slide', 'All that is left of the class. I want every one of them at dinner.'],
        ['zcount', 'back', 'Make me proud. I have written "proud" on my hand. Somebody bring me my hand.']],
      { z5bye: 'The hat goes on the head, Kevin. The OTHER end.', z5plan: 'No, we can not drive it. We tried. That is why there is one bus.', z5prize: 'There is no award for asking.', zrules: 'After four in the afternoon you may chew. Not before.', zmove: 'You can not do both. Unless you can.', zcount: 'Fine. Today there is extra credit.' }),
    },
  };
  const ready = {
    0: { humans: { t: 'Hold the line', facts: [], sq: '', heads: US, go: 'Deploy' }, zombies: { t: 'Break the line', facts: [], sq: '', heads: [['basic0', 'You'], ['fast', 'Kevin'], ['basic2', 'Marge'], ['blur', '???']], go: 'Shamble out' } },
    3: { humans: { t: 'Lights on', facts: [], sq: '', heads: US, go: 'Deploy' }, zombies: { t: 'Lights out', facts: [], sq: '', heads: ZS(), go: 'Shamble out' } },
    4: { humans: { t: 'Get the interns', facts: [], sq: '', heads: US, go: 'Deploy' }, zombies: { t: 'Keep them in', facts: [], sq: '', heads: ZS(['boomer', 'Bub']), go: 'Shamble out' } },
    5: { humans: { t: 'Catch the last bus', facts: [], sq: '', heads: US, go: 'One last time' }, zombies: { t: 'Miss the bus', facts: [], sq: '', heads: ZS(), go: 'Say goodbye' } },
  };
  return { deck, ready };
})();
