'use strict';
// What is said in the briefings of the five TEST missions (6 deer, 7 kevin, 8 raid, 9 float, 10 seat). Same shape as decks.js.
{
  const mod = (place, steps, hands) => ({ who: 'Head mod', face: 'engineer', place: ['Lecture hall 101', place], steps, hands }), dean = (place, steps, hands) => ({ who: 'The Dean', face: 'dean', place: ['Banquet room B', place], steps, hands });
  const US = [['survivor', 'You'], ['ninja', 'Tess'], ['sniper', 'Moss'], ['engineer', 'Dee'], ['ofd', 'Ollie']], ZS = (a, b) => [['basic0', 'You'], a || ['fast', 'Kevin'], b || ['shield', 'Doris'], ['dean', 'The Dean'], ['basic2', 'Marge']];
  Object.assign(DECKS.deck, {
    6: {
      humans: mod('Test mission. The deer has the napkin', [
        ['t1deer', 'faces', 'This is a deer. I know you know that. I had to put it on a slide so it counts as training.'],
        ['t1napkin', 'slide', 'The Dean writes all his plans on napkins. Last night one of them blew onto that deer. Now the deer knows everything.'],
        ['t1herd', 'slide', 'You can not grab it. You can only be near it, and then it walks away from you. So stand where you do NOT want it to go.'],
        ['t1map', 'slide', 'We want it at the library steps. There is good grass there. If it eats in peace, somebody can read its head.'],
        ['t1rules', 'slide', 'No running, no darts, no singing. If it feels trapped it jumps over you, and we have all seen Greg try to duck.'],
        ['t1ask', 'back', 'Be calm. Be slow. Be a hedge. Off you go.']],
      { t1deer: 'It does not have a name. Do not give it a name. Fine. It is called Greg Two.', t1napkin: 'Yes, in gravy. It has dried. It is basically ink.', t1herd: 'No, you can not ride it there.', t1map: 'The dining hall has dinner rolls. That is the competition.', t1rules: 'Humming is allowed. In a minor key.', t1ask: 'The deer raised a hoof. No. That is just how it stands.' }),
      zombies: dean('Test mission. The Dean has lost something', [
        ['tz1lost', 'faces', 'Nobody panic. I am not panicking. I have lost ONE napkin with ALL of our secrets on it.'],
        ['tz1plan', 'slide', 'It is on a deer. The deer walks away from people. You are nearly people. So get behind it and walk.'],
        ['tz1rolls', 'slide', 'Take it to the dining hall. There are dinner rolls. Nothing on this campus can say no to a dinner roll, except Bub, who can not say anything.'],
        ['tz1not', 'slide', 'It is not food. Look at me. Marge. Look at me. It is NOT food.'],
        ['tz1not', 'back', 'Quiet feet, everybody. Pick yours up if one comes off.']],
      { tz1lost: 'It was my good napkin. It had a border.', tz1plan: 'No, you do not have to moo.', tz1rolls: 'They are from March. The deer does not know that.', tz1not: 'You may pat it. Once. With the back of a hand. Any hand.' }),
    },
    7: {
      humans: mod('Test mission. A walk with Kevin', [
        ['t2kevin', 'faces', 'Everybody, this is Kevin. Kevin, this is everybody. Do not lick everybody.'],
        ['t2plan', 'slide', 'The professor has a new spoonful of cure and needs somebody to try it on. Kevin said yes. We think. He said "Mmmh".'],
        ['t2map', 'slide', 'The professor put up a tent out west, near the deck. Kevin is at the lab, out east. Nobody thought about that until just now.'],
        ['t2how', 'slide', 'Kevin follows whoever is NEAREST. If that is you, he comes along. If that is a zombie, he goes home. Stay near him, but not THAT near.'],
        ['t2bored', 'slide', 'He gets bored after half a minute, so take turns. And do not shoot him. He sits down and stares at you until you feel bad.'],
        ['t2bored', 'back', 'One hand on your blaster, one hand waving a snack. Let us go for a walk.']],
      { t2kevin: 'No, he can not come to your party. He WAS your party.', t2plan: 'Yes, he can sign things. It says "K" and then it goes off the page.', t2map: 'We tried calling a taxi. They asked if he was house-trained.', t2how: 'Arm\'s length. Your arm. Not one you found.', t2bored: 'He likes birds, puddles and the word "Wednesday".' }),
      zombies: dean('Test mission. An empty chair', [
        ['tz2chair', 'faces', 'Look at that chair. Do you know whose chair that is? It is Kevin\'s chair. And it is EMPTY.'],
        ['tz2why', 'slide', 'They took him for a walk. They want to feed him medicine. If it works he will be normal, and he has not studied for that.'],
        ['tz2plan', 'slide', 'Kevin follows whoever is nearest. So be nearest. Then stroll home. If you turn round, he will still be there. It is lovely and a bit much.'],
        ['tz2plan', 'desk', 'And tag the people in between, of course. We are still who we are.'],
        ['tz2sign', 'slide', 'Marge made a sign. Nobody mention the spelling.'],
        ['tz2sign', 'back', 'Go and get our boy.']],
      { tz2chair: 'You can not have his chair. You have a floor.', tz2why: 'He would have to get a job, Doris. In an OFFICE.', tz2plan: 'No leash. We talked about the leash.', tz2sign: 'I said nobody mention it.' }),
    },
    8: {
      humans: mod('Test mission. Dinner time', [
        ['t3hungry', 'faces', 'I will keep this short, because my stomach is louder than the microphone.'],
        ['t3menu', 'slide', 'The kitchen is running again. Pizza. Nuggets. Pudding. I have not cried at a slide before.'],
        ['t3map', 'slide', 'It is all in the yard behind the dining hall. There is a fence round it, and there are cooks in it. The cooks are not wearing gloves. The cooks are not wearing all of their hands.'],
        ['t3how', 'slide', 'Ram the front gate all together, or sneak round to the back door. The back door is open. It is always open. That is how the raccoons got jobs.'],
        ['t3tray', 'slide', 'One oven, so one tray at a time. If you carry a tray you are slow, and it floats over your head. Drop it, and a zombie can take it back in.'],
        ['t3tray', 'back', 'Bring it all back to camp. No eating on the way. I will count the nuggets. Go!']],
      { t3hungry: 'That was not the door. That was Moss.', t3menu: 'There was a salad. We decided not to risk lives for it.', t3map: 'No, they did not wash. We can see them from here. We can SMELL them from here.', t3how: 'The ram is a bench. The bench is fine with it.', t3tray: 'Forty-one nuggets. I have a photo.' }),
      zombies: dean('Test mission. Kitchen staff only', [
        ['tz3apron', 'faces', 'Aprons on! Other way round, Bub. That is a cape. Actually, leave it.'],
        ['tz3why', 'slide', 'The humans have run out of granola bars. They will come here. They will want seconds. Nobody has ever wanted seconds.'],
        ['tz3plan', 'slide', 'Stay in the yard. Watch the gate AND the back door. If a tray leaves, follow the tray, tag the waiter and stand on it. It goes back in the oven.'],
        ['tz3star', 'slide', 'If we close on time I am putting us in for a star. It is a sticker. It is off a banana.'],
        ['tz3star', 'back', 'Hands washed? Whose hands? Never mind. Places, everybody!']],
      { tz3apron: 'The hat stays on. The hair does not have to.', tz3why: 'No, you can not have a tray. You HAD a tray. You ate the tray.', tz3plan: 'If you drop it, it is still pudding.', tz3star: 'It says "ripe". That is also praise.' }),
    },
    9: {
      humans: mod('Test mission. There is a parade', [
        ['t4parade', 'faces', 'Can you hear that? That is a tuba. We do not have a tuba. Somebody is doing that with their mouth.'],
        ['t4float', 'slide', 'The Dean has built a parade float. It is a giant paper burger on a lawn mower. It is honestly quite good.'],
        ['t4map', 'slide', 'The parade route goes past the dining hall, over the crossroads and through the lab. I do not mean past the lab. I mean THROUGH.'],
        ['t4how', 'slide', 'Stand in the ring and lean on it. One person slows it down, a few of you hold it. Every zombie in the ring cancels one of you out.'],
        ['t4candy', 'slide', 'It makes two candy stops, and more of them join each time. Four minutes, then its permit runs out. Yes, he got a permit. From himself.'],
        ['t4candy', 'back', 'You are a very small, very brave traffic jam. Go!']],
      { t4parade: 'It is Doris. She is really very talented.', t4float: 'No, the burger is not to scale. That is the point of the burger.', t4map: 'We asked them to turn left. They waved.', t4how: 'Lift with your back this time. No. Wait. Not that either.', t4candy: 'The candy is buttons. Some of them are from my coat.' }),
      zombies: dean('Test mission. Rehearsal', [
        ['tz4band', 'faces', 'Places! Tubas on the left. Doris, you are the tubas.'],
        ['tz4why', 'slide', 'Everybody loves a parade. And if the parade happens to roll over a laboratory, well. That is show business.'],
        ['tz4plan', 'slide', 'It rolls by itself, slowly. It rolls faster when you push. Humans will lean on it. Every one of you in the ring cancels one of them.'],
        ['tz4candy', 'slide', 'Two candy stops, and at each one we get new friends. Throw the candy AT people. It is more festive.'],
        ['tz4candy', 'back', 'Smile! With teeth! Whoever has teeth! And ... parade!']],
      { tz4band: 'The triangle is not a snack. It was, but it is not now.', tz4why: 'It took me nine weeks. Do not lean on the bun.', tz4plan: 'You may wave with both hands. You may borrow a third.', tz4candy: 'Yes, the blue ones are off Bub\'s shirt.' }),
    },
    10: {
      humans: mod('Test mission. Save a seat', [
        ['t5bus', 'faces', 'We have the bus. We have the driver. We nearly have an engine.'],
        ['t5late', 'slide', 'What we do not have is everybody. Two squads are still at the lab. They stopped to go to the toilet. All ten of them.'],
        ['t5how', 'slide', 'Hold the ring until it starts. When it is nearly running, the late ones set off. It is a long walk, and they are not quiet about it.'],
        ['t5choice', 'slide', 'And then it is up to you. Stand at the front of the bus and it leaves. Whoever is in the ring gets a seat. Whoever is not gets a wave.'],
        ['t5choice', 'desk', 'I am not going to tell you when to go. I am going to look at you. Like this. For the rest of my life.'],
        ['t5choice', 'back', 'No pressure. Some pressure. Off you go!']],
      { t5bus: 'The horn works. The horn is all that works.', t5late: 'I SAID go before we leave. I say it every time.', t5how: 'It goes "chugga". Then it goes "chugga chugga". The second one is good.', t5choice: 'If you are not in the ring yourself, it leaves without YOU. It has happened. Hello, Moss.' }),
      zombies: dean('Test mission. Seating plan', [
        ['tz5seats', 'faces', 'I have done a seating plan for that bus. It is very simple. Nobody.'],
        ['tz5late', 'slide', 'Ten of them are late. They have to walk the WHOLE campus to get here. Past us. With their shoelaces open.'],
        ['tz5plan', 'slide', 'So. Some of you go in the ring and scare the driver. Some of you go east and say hello. You decide. I believe in you, with exceptions.'],
        ['tz5plan', 'desk', 'When it starts, they will wait for their friends. Love is a wonderful thing. It is also very slow.'],
        ['tz5bye', 'slide', 'Every empty seat is a little victory. I have saved some for Kevin\'s legs.'],
        ['tz5bye', 'back', 'Go on. Miss that bus for them.']],
      { tz5seats: 'No, you can not have the window. There is no window for you. There is no bus for you.', tz5late: 'It is not mean. It is punctual.', tz5plan: 'You can not do both. You have one body. Mostly.', tz5bye: 'He puts them up. It is very rude, but they do come off.' }),
    },
  });
  const R = (h, z, hg, zg, a, b) => ({ humans: { t: h, facts: [], sq: '', heads: US, go: hg }, zombies: { t: z, facts: [], sq: '', heads: ZS(a, b), go: zg } });
  Object.assign(DECKS.ready, { 6: R('Herd the deer', 'Get the napkin back', 'Tiptoe out', 'Tiptoe out, sort of'), 7: R('Walk Kevin', 'Bring Kevin home', 'Go for a walk', 'Fetch him', ['boomer', 'Bub']), 8: R('Raid the kitchen', 'Guard the kitchen', 'Get dinner', 'Open the kitchen', ['boomer', 'Bub']), 9: R('Stop the parade', 'Push the float', 'Block the road', 'Start the music', null, ['shield', 'Doris (tuba)']), 10: R('Save a seat', 'Empty seats', 'To the bus', 'To the bus stop') });
}
