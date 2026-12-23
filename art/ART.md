# Art guide (draft, V21 chibi models)

- **Proportions:** 2.2 units tall, head just under half of it. Small body, chunky hands and shoes. No neck to speak of.
- **Built in code:** `art/chibi.py` (Blender, headless). Change numbers there and render again. Hand-made edits go in a separate file that no script writes to.
- **Rigid parts, no skeleton:** head, torso, arms, hands, legs, shoes. Each turns around its joint, the way `person()` in world3d.js moves them.
- **Shapes:** soft boxes, big curves. Hair is a few fat locks. Nothing thinner than a finger: the game camera is high up and characters are small.
- **Detail, in this order:** baked shading in the vertex colours, then one shared texture sheet (faces, prints, logos), then stepped light with a bright rim. No cloth or skin texture.
- **Budget:** 1,000 to 1,500 triangles for a dressed character, 256 px for a face.
- **Humans:** warm skin, bright clothes, dark eyes. **Zombies:** green skin, torn clothes, glowing eyes. Must be told apart in one look from the game camera.
- **Bandanas (club rule, no exceptions):** orange. Humans wear one on the arm, never on the head. Zombies wear one on the head, never on the arm. A zombie that has been stunned takes its headband off and puts it back on only when it is back in.
- **Tank:** orange vest at all times. When stunned (3 s) the headband comes off and the vest stays on; the headband goes back on as it shouts TANK!
- **Sapper:** cannot be stunned, so its bandana never comes off. It is tied round the hard hat, above the brim, so it shows from the game camera.
- **Demon:** cannot be stunned, so its headband never comes off. **Jack:** stunned for 3.5 s like a Tank: headband off, then back on. No flags on the model. Jack stumbles: a weaving path, never a straight line, swaying from side to side with the arms out for balance.
- **Hats** (Sapper, John Zena): the bandana is tied round the hat, never hidden under it.
- **BFZ:** two noodles, cannot be stunned, so its headband never comes off. **OZ:** keeps its human clothes and hair; at the reveal the bandana moves from arm to head. **The Mod:** referee stripes, whistle, arm up for RULE CHECK. **John Zena:** hidden = a pale outline only; headband off while knocked out by a wall.
- **Rum:** squat brown bottle, cork, red cross on the label; carried in both hands.
- **The Dean:** gown, gold stole, tasselled cap, round glasses, a paper marked F. **Zanta:** the real zombie Santa, round belly, full beard. **Mall Santa:** a fake: huge, coat too short, beard slipped, hand bell. Both hats carry the bandana above the fur.
- **Gingerbread Man:** flat cookie, icing face, three sizes for the split. **Krampus:** curled horns, tongue, chain, sack. **CampuZ Zecurity:** golf cart with no roof, so the driver's bandana and the caught human (arm bandana) show from above; lights on a hoop.
- **Players:** never orange round a human head (hat, band, bright orange hair): from above that means zombie. Every player has the arm bandana, over a sleeve in another colour.
  Approved looks: Survivor blue dart tee, backpack. Sock Ninja black leather jacket, black and red cap, sunglasses, sock, no blaster. Sniper camo jacket, green wide-brimmed hat. Engineer tan utility vest over plaid, yellow cap, eyeglasses. Invictus orange V tee, light blue sleeves, blue sunglasses. DDW purple leather jacket, purple cowboy hat, beard. OFD light blue 01 jersey, backward cap, sunglasses, orange shoes.
- **Wardrobe (humans, mix and match):** sunglasses, eyeglasses; ball cap (forward or backward), beret, wide-brimmed hat, cowboy hat; T-shirt, jacket, vest, tank graphic jersey. Vary colours, patterns (stripes, plaid, camo, tie-dye, pinstripe) and fabrics (denim, leather, quilt, knit, mesh). Purple camo turns up now and then (rare, about 1 outfit in 10). Never orange on a human hat; never an orange vest (that is the Tank). The arm bandana goes over every sleeve.
  Cloth is drawn by code into one small sheet per character: face, shirt, outer layer.
- **Hair at the back:** one mass in three or four wide clumps with a soft hem, never a row of separate pointed locks (they look like teeth). Short enough, and narrow enough at the bottom, that the arm bandana shows.
- **Blasters:** the game's own models (`node art/export-guns.js` writes guns.json), held in both hands; OFD can hold two. **ZTDM:** red or blue pull-over vest with a white number, over any outfit. **Christmas:** Santa hats; no bandana on a human's hat.
- **Fast:** a Naruto run: body leaned far forward, head up, arms straight back.
- **Boomer:** marches like a drum major, staff upright, skull on top, knees high. Shot: it stops, holds the staff level and the whole body spins while it booms. It shouts BOOM only at the moment it is shot and while it booms, never while walking. The Boomer itself does not tag. Zombies that are out run to a booming Boomer, slingshot half a lap around it and are back in, headband on and able to tag. This is the only exception to the respawn rule (out of human sight and 10 body lengths away).
- **Our own designs only.** Reference pictures set the mood and are never copied, traced or fed to a generator.
- **Approval:** every model gets a picture (front, side, back, game camera) and a yes from the project owner before it goes in the game. Accessories are approved as one set.
