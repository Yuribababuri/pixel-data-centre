// Pets: cats and dogs you can adopt from the shelter or buy from breeders (20 common breeds of each),
// feed, play with and pet. Every pet is a girl or a boy, so two happy pets of the same kind can have
// babies, and different breeds give crossbreeds that mix their parents' looks. There is also a secret
// snow leopard (unlocked with a code) that only eats meat. They wander round the building, eat from
// bowls, nap in beds and climb cat trees. Happy pets cheer everyone up: +2% job pay each (up to +10%).
(function (G) {
  const SP = G.sprites, make = SP._make, mix = SP.mix, shade = SP.shade, T = G.TILE;
  const P = (G.pets = {});
  const MAX = 12;

  // ---------------------------------------------------------------- the 20 breeds
  // coat: [name, base colour, pattern, second colour, eye colour]
  // patterns: solid, tabby, mackerel, point, bicolor, tuxedo, calico, tortie, spotted, ticked, mitted, smoke
  const B = (id, name, fur, price, ears, coats, note) => ({ id, name, fur, price, ears, coats, note });
  P.BREEDS = [
    B('dsh', 'Domestic Shorthair', 'short', 0, 'normal', [['Orange tabby', '#f0a04b', 'tabby', '#c46a1e', '#9be36b'], ['Black', '#2e2a33', 'solid', '#1b181f', '#f2c94c'], ['Tuxedo', '#2e2a33', 'tuxedo', '#f6f2ea', '#9be36b'], ['Grey tabby', '#9a9aa4', 'tabby', '#5f5f6c', '#f2c94c'], ['Calico', '#f6f2ea', 'calico', '#e8913a', '#9be36b'], ['Tortoiseshell', '#3a2b26', 'tortie', '#d9822b', '#f2c94c']], 'The everyday moggy. Every one is different.'),
    B('dlh', 'Domestic Longhair', 'long', 0, 'normal', [['Brown tabby', '#a07850', 'tabby', '#5e4029', '#9be36b'], ['White', '#f6f2ea', 'solid', '#e2ddd2', '#7ec8f2'], ['Smoke grey', '#7d7d88', 'smoke', '#e9e9ef', '#f2c94c'], ['Ginger & white', '#f0a04b', 'bicolor', '#f6f2ea', '#9be36b']], 'Fluffy and full of opinions.'),
    B('mainecoon', 'Maine Coon', 'long', 900, 'tufted', [['Brown tabby', '#9a6e45', 'mackerel', '#4f3520', '#e6b84a'], ['Red', '#d98a45', 'tabby', '#a5551f', '#e6b84a'], ['Black smoke', '#33303a', 'smoke', '#c9c6d0', '#e6b84a']], 'A gentle giant with lynx-tipped ears.'),
    B('ragdoll', 'Ragdoll', 'long', 1100, 'normal', [['Seal bicolour', '#efe6d6', 'point', '#5a4334', '#5aa8f0'], ['Blue mitted', '#eef0f4', 'mitted', '#7e8aa3', '#5aa8f0']], 'Goes floppy when you pick it up.'),
    B('british', 'British Shorthair', 'short', 1000, 'round', [['Blue', '#8b95a6', 'solid', '#6f788a', '#e89a3c'], ['Lilac', '#c3b4bd', 'solid', '#a497a0', '#e89a3c']], 'Round face, round eyes, round everything.'),
    B('persian', 'Persian', 'long', 1000, 'small', [['White', '#f7f4ee', 'solid', '#e4ded3', '#5aa8f0'], ['Cream', '#f1d9b0', 'solid', '#dcc08f', '#e89a3c'], ['Chinchilla', '#e9e9ef', 'smoke', '#8e8e98', '#4fbf7a']], 'A flat-faced cloud of fur.'),
    B('siamese', 'Siamese', 'short', 700, 'big', [['Seal point', '#efe1c8', 'point', '#4a3428', '#3f8ff0'], ['Blue point', '#eef0f4', 'point', '#6f7890', '#3f8ff0']], 'Very chatty. Will tell you about its day.'),
    B('bengal', 'Bengal', 'short', 1500, 'normal', [['Brown spotted', '#d9a35a', 'spotted', '#4a3020', '#7ed36b'], ['Snow', '#efe9df', 'spotted', '#8c7e70', '#3f8ff0']], 'A tiny leopard that loves water.'),
    B('sphynx', 'Sphynx', 'none', 1800, 'big', [['Pink', '#e9b8a8', 'solid', '#d39b8b', '#7ed36b'], ['Grey', '#b2a6a8', 'solid', '#95898b', '#f2c94c']], 'No fur, all cuddles. Likes warm laps.'),
    B('fold', 'Scottish Fold', 'short', 1200, 'fold', [['Silver tabby', '#c4c6cc', 'tabby', '#6e7078', '#e89a3c'], ['Cream', '#efd5ab', 'solid', '#d8b985', '#e89a3c']], 'Folded ears and an owl-like face.'),
    B('abyssinian', 'Abyssinian', 'short', 900, 'big', [['Ruddy', '#c9803f', 'ticked', '#7a4520', '#7ed36b'], ['Sorrel', '#d79a6a', 'ticked', '#9b5a33', '#e6b84a']], 'Busy, curious and always climbing.'),
    B('russianblue', 'Russian Blue', 'short', 800, 'normal', [['Blue', '#7f8ca0', 'solid', '#64708a', '#5fd07a']], 'Silvery-blue coat and bright green eyes.'),
    B('norwegian', 'Norwegian Forest Cat', 'long', 900, 'tufted', [['Brown tabby & white', '#9a7350', 'bicolor', '#f3eee4', '#7ed36b'], ['Silver', '#c9cbd2', 'mackerel', '#6b6e78', '#e6b84a']], 'Built for snowy forests. Big fluffy tail.'),
    B('birman', 'Birman', 'long', 900, 'normal', [['Seal point', '#efe3cc', 'mitted', '#5a4334', '#3f8ff0']], 'Colourpoint with neat white gloves.'),
    B('exotic', 'Exotic Shorthair', 'short', 1100, 'small', [['Cream', '#efd2a2', 'solid', '#d4b37f', '#e89a3c'], ['Red tabby', '#e19a55', 'tabby', '#b06327', '#e89a3c']], 'A Persian in pyjamas. Easy to brush.'),
    B('american', 'American Shorthair', 'short', 600, 'normal', [['Silver tabby', '#c7c9cf', 'mackerel', '#3e3f46', '#7ed36b'], ['Brown tabby', '#a8845a', 'tabby', '#4d3520', '#e6b84a']], 'Sturdy, easy-going and good with people.'),
    B('devonrex', 'Devon Rex', 'curly', 1100, 'huge', [['Cream', '#e6cfa6', 'solid', '#c9ad80', '#e6b84a'], ['Blue', '#99a2b2', 'solid', '#7b8496', '#e6b84a']], 'Wavy fur, pixie face and enormous ears.'),
    B('burmese', 'Burmese', 'short', 700, 'normal', [['Sable', '#6b4a33', 'solid', '#4f3524', '#e6b84a'], ['Champagne', '#c9a27a', 'solid', '#a8805a', '#e6b84a']], 'Glossy, heavy and a big softie.'),
    B('siberian', 'Siberian', 'long', 1200, 'tufted', [['Golden tabby', '#d6a462', 'tabby', '#8a5a2a', '#7ed36b'], ['Blue & white', '#8f98aa', 'bicolor', '#f3eee4', '#e6b84a']], 'Triple-coated and loves the cold.'),
    B('oriental', 'Oriental Shorthair', 'short', 800, 'huge', [['Ebony', '#2a262d', 'solid', '#17141a', '#5fd07a'], ['Chestnut', '#7a4a32', 'solid', '#5a3322', '#5fd07a']], 'Long and slender, with very big ears.'),
  ];
  P.breedById = Object.fromEntries(P.BREEDS.map((b) => [b.id, b]));
  for (const b of P.BREEDS) b.species = 'cat';

  // ---------------------------------------------------------------- the 20 dog breeds
  // size: s, m, l, xl · snout: long, short, flat · ears: up, bat, floppy, long, fold, rose, tip
  // tail: long, otter, curl, stub, plume, pom · fur: short, long, curly, wiry
  // dog coat patterns: solid, saddle, points, bicolor, tricolor, mask, husky, merle, brindle, patches
  const D = (id, name, size, snout, ears, tail, fur, price, coats, note, extra) => Object.assign({ id, name, size, snout, ears, tail, fur, price, coats, note, species: 'dog' }, extra || {});
  P.DOGS = [
    D('labrador', 'Labrador Retriever', 'l', 'long', 'floppy', 'otter', 'short', 1200, [['Yellow', '#e8c27a', 'solid', '#d1a65c', '#6b4226'], ['Black', '#2c2930', 'solid', '#1c1a20', '#6b4226'], ['Chocolate', '#6e4630', 'solid', '#553322', '#c9922f']], 'Friendly, greedy and always up for a swim.'),
    D('gsd', 'German Shepherd', 'l', 'long', 'up', 'long', 'short', 1500, [['Black & tan', '#c4874a', 'saddle', '#2c2930', '#6b4226'], ['Sable', '#9a7a52', 'saddle', '#4a3a2a', '#6b4226']], 'Clever, loyal and loves a job to do.'),
    D('golden', 'Golden Retriever', 'l', 'long', 'floppy', 'plume', 'long', 1400, [['Golden', '#e0a95a', 'solid', '#c48a3e', '#6b4226'], ['Cream', '#efd8a8', 'solid', '#d8bd86', '#6b4226']], 'A sunny fluffball who loves everyone.'),
    D('frenchie', 'French Bulldog', 's', 'flat', 'bat', 'stub', 'short', 1800, [['Fawn', '#d8b483', 'mask', '#3a3036', '#3a2418'], ['Brindle', '#5a4636', 'brindle', '#2c2428', '#3a2418'], ['Cream', '#f0e2c6', 'solid', '#dccaa8', '#3a2418']], 'Bat ears, snores loudly, very cuddly.'),
    D('bulldog', 'Bulldog', 'm', 'flat', 'rose', 'stub', 'short', 1600, [['Fawn & white', '#d6a56a', 'bicolor', '#f6f2ea', '#3a2418'], ['Red brindle', '#a8643a', 'brindle', '#5a3020', '#3a2418']], 'Wrinkly, stubborn and a big softie.'),
    D('poodle', 'Poodle', 'm', 'long', 'floppy', 'pom', 'curly', 1300, [['White', '#f4f1ea', 'solid', '#dcd6ca', '#2a1d18'], ['Black', '#2a272e', 'solid', '#1a181d', '#6b4226'], ['Apricot', '#e8b07a', 'solid', '#cf935a', '#2a1d18']], 'Smart, springy and does not shed.'),
    D('beagle', 'Beagle', 'm', 'long', 'long', 'long', 'short', 800, [['Tricolour', '#c98a4a', 'tricolor', '#f6f2ea', '#4a2a18'], ['Lemon & white', '#e6c27a', 'bicolor', '#f6f2ea', '#4a2a18']], 'Follows its nose everywhere. Howls.'),
    D('rottweiler', 'Rottweiler', 'l', 'long', 'floppy', 'stub', 'short', 1400, [['Black & tan', '#2a262c', 'points', '#b5642e', '#4a2a18']], 'A gentle guard who thinks it is a lapdog.'),
    D('dachshund', 'Dachshund', 's', 'long', 'long', 'long', 'short', 1000, [['Red', '#b5602e', 'solid', '#8a4520', '#3a2418'], ['Black & tan', '#2a262c', 'points', '#b5642e', '#3a2418'], ['Dapple', '#7a5236', 'merle', '#c9b8a6', '#3a2418']], 'A long sausage on tiny legs.', { long: true }),
    D('corgi', 'Pembroke Welsh Corgi', 's', 'long', 'up', 'stub', 'short', 1500, [['Red & white', '#d98a45', 'bicolor', '#f6f2ea', '#3a2418'], ['Tricolour', '#c98a4a', 'tricolor', '#f6f2ea', '#3a2418']], 'Short legs, big bark, fluffy bottom.', { long: true }),
    D('yorkie', 'Yorkshire Terrier', 's', 'short', 'up', 'stub', 'long', 1100, [['Blue & tan', '#c79a5a', 'saddle', '#5a6478', '#2a1d18']], 'A tiny terrier with a big personality.'),
    D('boxer', 'Boxer', 'l', 'flat', 'floppy', 'stub', 'short', 1200, [['Fawn', '#c98a4a', 'mask', '#2c2428', '#3a2418'], ['Brindle', '#8a5a36', 'brindle', '#3a2a22', '#3a2418']], 'Bouncy, goofy and full of beans.'),
    D('husky', 'Siberian Husky', 'l', 'long', 'up', 'curl', 'long', 1300, [['Grey & white', '#7d8494', 'husky', '#f4f4f8', '#6cc3ff'], ['Red & white', '#b8703e', 'husky', '#f4f4f8', '#c9922f'], ['Black & white', '#2e2c34', 'husky', '#f4f4f8', '#6cc3ff']], 'Talks back, loves snow and running.'),
    D('shihtzu', 'Shih Tzu', 's', 'flat', 'long', 'plume', 'long', 1000, [['Gold & white', '#d9a75a', 'bicolor', '#f6f2ea', '#2a1d18'], ['Black & white', '#2e2c34', 'bicolor', '#f6f2ea', '#2a1d18']], 'A silky lion dog who loves laps.'),
    D('collie', 'Border Collie', 'm', 'long', 'tip', 'plume', 'long', 1100, [['Black & white', '#2a272e', 'bicolor', '#f6f2ea', '#6b4226'], ['Blue merle', '#8a909c', 'merle', '#2a272e', '#6cc3ff'], ['Red & white', '#9a5a36', 'bicolor', '#f6f2ea', '#c9922f']], 'The cleverest dog there is. Herds the cats.'),
    D('cavalier', 'Cavalier King Charles', 's', 'short', 'long', 'plume', 'long', 1500, [['Blenheim', '#b5602e', 'bicolor', '#f6f2ea', '#2a1d18'], ['Ruby', '#9a3e22', 'solid', '#7a2e18', '#2a1d18']], 'Silky ears and the sweetest face.'),
    D('chihuahua', 'Chihuahua', 's', 'short', 'bat', 'curl', 'short', 900, [['Fawn', '#e0b47a', 'solid', '#c99a5e', '#2a1d18'], ['Chocolate', '#6a4430', 'solid', '#4e3020', '#c9922f'], ['Black & tan', '#2a262c', 'points', '#c98a4a', '#2a1d18']], 'Tiny, brave and always shivering.'),
    D('pug', 'Pug', 's', 'flat', 'rose', 'curl', 'short', 1200, [['Fawn', '#e2c08e', 'mask', '#2c2428', '#2a1d18'], ['Black', '#2a272e', 'solid', '#1a181d', '#2a1d18']], 'A wrinkly little clown that snorts.'),
    D('dane', 'Great Dane', 'xl', 'long', 'floppy', 'long', 'short', 1800, [['Fawn', '#d6a56a', 'mask', '#2c2428', '#4a2a18'], ['Harlequin', '#f4f1ea', 'merle', '#2a272e', '#4a2a18'], ['Blue', '#6a7384', 'solid', '#545c6c', '#c9922f']], 'A gentle giant. Taller than you on its back legs.'),
    D('jackrussell', 'Jack Russell Terrier', 's', 'long', 'fold', 'stub', 'wiry', 900, [['White & tan', '#f6f2ea', 'patches', '#c4823e', '#3a2418'], ['Tricolour', '#f6f2ea', 'patches', '#2a272e', '#3a2418']], 'Endless energy. Digs. Jumps very high.'),
  ];
  P.dogById = Object.fromEntries(P.DOGS.map((b) => [b.id, b]));
  // the secret one
  P.LEOPARD = { id: 'snowleopard', name: 'Snow Leopard', species: 'leopard', fur: 'long', ears: 'round', price: 25000, coats: [['Snow', '#e8e6e0', 'rosette', '#55555f', '#9fd8cc']], note: 'A rare, shy mountain cat. Only eats meat.' };
  P.SPECIES = {
    cat: { name: 'Cat', baby: 'Kitten', icon: '🐱', sound: 'meow', speed: 42 },
    dog: { name: 'Dog', baby: 'Puppy', icon: '🐶', sound: 'woof', speed: 50 },
    leopard: { name: 'Snow leopard', baby: 'Cub', icon: '🐆', sound: 'chuff', speed: 46 },
  };
  P.SECRET = 'snowleopard';
  const speciesOf = (c) => c.species || 'cat';
  const breedDef = (species, id) => (species === 'dog' ? P.dogById[id] : species === 'leopard' ? P.LEOPARD : P.breedById[id]);
  // everything that decides how a pet looks: from its breed, or its own mix for crossbreeds
  P.info = function (c) {
    const sp = speciesOf(c);
    if (c.mix) return Object.assign({ species: sp, name: c.mix.name, mixed: true }, c.mix.traits, { coat: c.mix.coat });
    const br = breedDef(sp, c.breed) || (sp === 'dog' ? P.DOGS[0] : P.BREEDS[0]);
    const coat = br.coats[(c.coat || 0) % br.coats.length];
    return { species: sp, name: br.name, fur: br.fur, ears: br.ears, size: br.size, snout: br.snout, tail: br.tail, long: br.long, coat, breed: br };
  };
  const NAMES = ['Mochi', 'Pixel', 'Biscuit', 'Luna', 'Miso', 'Tofu', 'Pepper', 'Nimbus', 'Bean', 'Ziggy', 'Waffles', 'Juniper', 'Socks', 'Clover', 'Byte', 'Noodle', 'Pumpkin', 'Sprout', 'Mittens', 'Olive', 'Toast', 'Cosmo', 'Hazel', 'Ramen', 'Widget', 'Maple', 'Nugget', 'Smudge', 'Kiwi', 'Data'];

  const DOG_NAMES = ['Buddy', 'Biscuit', 'Maple', 'Rocket', 'Pickle', 'Teddy', 'Nugget', 'Scout', 'Bramble', 'Dexter', 'Poppy', 'Waffle', 'Murphy', 'Pebble', 'Ziggy', 'Rosie', 'Bolt', 'Honey', 'Otis', 'Kiwi', 'Bruno', 'Daisy', 'Gizmo', 'Fudge'];
  const LEOPARD_NAMES = ['Frost', 'Yeti', 'Snowball', 'Kailash', 'Nima', 'Everest', 'Blizzard', 'Misty'];

  // ---------------------------------------------------------------- shop
  P.FOOD = [
    { id: 'kibble', name: 'Crunchy kibble', icon: '🥣', pack: 10, price: 20, hunger: 0.45, who: ['cat'], bowl: true, desc: 'Everyday dry cat food. 10 meals.' },
    { id: 'wet', name: 'Wet food pouches', icon: '🥫', pack: 6, price: 24, hunger: 0.65, fun: 0.05, who: ['cat'], bowl: true, desc: 'Tasty gravy for cats. 6 meals.' },
    { id: 'fish', name: 'Fresh fish', icon: '🐟', pack: 3, price: 30, hunger: 0.9, love: 0.15, who: ['cat'], desc: 'A real treat for cats. 3 meals.' },
    { id: 'treat', name: 'Cat treats', icon: '🍪', pack: 12, price: 15, hunger: 0.1, love: 0.2, who: ['cat'], desc: 'Little snacks they adore. 12 treats.' },
    { id: 'dogfood', name: 'Dog food', icon: '🥫', pack: 10, price: 22, hunger: 0.5, who: ['dog'], bowl: true, desc: 'Meaty chunks for dogs. 10 meals.' },
    { id: 'chew', name: 'Dog chews', icon: '🦴', pack: 8, price: 18, hunger: 0.1, love: 0.2, fun: 0.1, who: ['dog'], desc: 'Something to gnaw. 8 chews.' },
    { id: 'meat', name: 'Raw meat', icon: '🥩', pack: 4, price: 60, hunger: 0.8, love: 0.1, who: ['leopard', 'dog'], desc: 'Big cuts of meat. The only thing a snow leopard eats. 4 meals.' },
  ];
  P.TOYS = [
    { id: 'mouse', name: 'Toy mouse', icon: '🐭', price: 10, fun: 0.35, who: ['cat', 'leopard'], desc: 'Squeaky, batted under every sofa.' },
    { id: 'yarn', name: 'Ball of yarn', icon: '🧶', price: 8, fun: 0.3, who: ['cat', 'leopard'], desc: 'Gets everywhere. Cats love it.' },
    { id: 'feather', name: 'Feather wand', icon: '🪶', price: 25, fun: 0.5, who: ['cat', 'leopard'], desc: 'Wave it about for big pounces.' },
    { id: 'laser', name: 'Laser pointer', icon: '🔴', price: 40, fun: 0.55, who: ['cat', 'dog', 'leopard'], desc: 'The red dot must be caught.' },
    { id: 'ball', name: 'Tennis ball', icon: '🎾', price: 8, fun: 0.45, who: ['dog'], desc: 'Throw it, they bring it back. Forever.' },
    { id: 'rope', name: 'Rope toy', icon: '🪢', price: 15, fun: 0.4, who: ['dog', 'leopard'], desc: 'For tug of war.' },
    { id: 'squeaky', name: 'Squeaky duck', icon: '🦆', price: 12, fun: 0.35, who: ['dog'], desc: 'Squeak squeak squeak.' },
  ];
  const eats = (c, f) => f.who.includes(speciesOf(c));
  P.FURN = [
    { id: 'catbowl', name: 'Food bowl', icon: '🥣', price: 15, desc: 'Fill it with kibble, wet food or dog food and hungry cats and dogs eat by themselves, even while you are away.' },
    { id: 'catbed', name: 'Pet bed', icon: '🛏️', price: 45, desc: 'A cosy spot for naps. Sleeping pets get happier.' },
    { id: 'scratcher', name: 'Scratching post', icon: '🪵', price: 35, desc: 'Cats play here on their own.' },
    { id: 'cattree', name: 'Cat tree', icon: '🌳', price: 120, desc: 'Climb, perch and play. Lots of fun.' },
  ];
  const foodById = Object.fromEntries(P.FOOD.map((f) => [f.id, f]));
  const toyById = Object.fromEntries(P.TOYS.map((f) => [f.id, f]));
  G.DECOR.catbowl = { w: 1, h: 1, name: 'Food bowl', pet: true, say: ['The bowl.'] };
  G.DECOR.catbed = { w: 1, h: 1, name: 'Pet bed', pet: true, say: ['Covered in fur. Lovely.'] };
  G.DECOR.scratcher = { w: 1, h: 1, name: 'Scratching post', pet: true, say: ['Shredded to bits. Good.'] };
  G.DECOR.cattree = { w: 1, h: 1, name: 'Cat tree', pet: true, say: ['Three floors of cat luxury.'] };

  // ---------------------------------------------------------------- state
  P.ensure = function (s) {
    if (!s.pets) s.pets = [];
    if (!s.petStock) s.petStock = { food: {}, toys: {} };
    for (const c of s.pets) { c.hunger = c.hunger ?? 0.8; c.fun = c.fun ?? 0.7; c.love = c.love ?? 0.6; if (!c.species) c.species = 'cat'; if (!c.sex) c.sex = Math.random() < 0.5 ? 'f' : 'm'; }
    if (!s.petSecrets) s.petSecrets = {};
  };
  const mood = (c) => (c.hunger * 0.4 + c.fun * 0.3 + c.love * 0.3);
  P.mood = mood;
  P.happyCount = (s) => (s.pets || []).filter((c) => mood(c) >= 0.6).length;
  const day = (s) => (s.gameTime || 0) / 86400;
  P.isBaby = (s, c) => c.babyDay != null && day(s) - c.babyDay < 1;
  P.sexIcon = (c) => (c.sex === 'f' ? '<span class="sexf" title="Girl">♀</span>' : '<span class="sexm" title="Boy">♂</span>');
  P.label = (s, c) => { const i = P.info(c), sp = P.SPECIES[i.species]; return `${i.name}${P.isBaby(s, c) ? ' ' + sp.baby.toLowerCase() : ''}`; };
  P.payBonus = (s) => Math.min(0.1, P.happyCount(s) * 0.02);
  const moodWord = (c) => { const m = mood(c); return m >= 0.8 ? 'Over the moon' : m >= 0.6 ? 'Happy' : m >= 0.4 ? 'Okay' : m >= 0.2 ? 'Grumpy' : 'Miserable'; };

  // today's shelter cats: mostly moggies, a few pedigrees that need a new home
  P.shelter = function (s) {
    const day = Math.floor((s.gameTime || 0) / 86400);
    const r = G.rng(5150 + day * 13);
    const taken = new Set(s.adopted || []);
    const out = [];
    for (let i = 0; i < 5; i++) {
      const dog = i >= 3; // three cats and two dogs a day
      const pool = dog ? P.DOGS.map((b) => b.id) : r() < 0.75 ? ['dsh', 'dsh', 'dlh'] : P.BREEDS.map((b) => b.id).filter((id) => id !== 'dsh' && id !== 'dlh');
      const breed = G.pick(r, pool), br = dog ? P.dogById[breed] : P.breedById[breed];
      const key = day + ':' + i;
      const sex = r() < 0.5 ? 'f' : 'm';
      if (taken.has(key)) continue;
      out.push({ key, species: dog ? 'dog' : 'cat', sex, breed, coat: Math.floor(r() * br.coats.length), name: G.pick(r, dog ? DOG_NAMES : NAMES), age: 1 + Math.floor(r() * 12), fee: 30 + Math.floor(r() * 6) * 10, trait: G.pick(r, ['Loves laps', 'Very playful', 'Shy at first', 'Food-motivated', 'Follows you around', 'Talks a lot', 'Sleepy', 'Brave explorer']) });
    }
    return out;
  };
  function newCat(s, breed, coat, name, species, sex) {
    const p = s.player;
    species = species || 'cat';
    const list = species === 'dog' ? DOG_NAMES : species === 'leopard' ? LEOPARD_NAMES : NAMES;
    const used = new Set(s.pets.map((x) => x.name)), free = list.filter((n) => !used.has(n));
    const c = { id: G.uid(), species, sex: sex || (Math.random() < 0.5 ? 'f' : 'm'), name: name || (free.length ? free : list)[Math.floor(Math.random() * (free.length || list.length))], breed, coat, hunger: 0.7, fun: 0.6, love: 0.4, x: p.x, y: p.y, dir: 'right', act: 'sit', t: 1, site: s.siteId, born: s.gameTime };
    s.pets.push(c);
    return c;
  }
  P.adopt = function (s, key) {
    const a = P.shelter(s).find((x) => x.key === key);
    if (!a || s.pets.length >= MAX || s.money < a.fee) return null;
    s.money -= a.fee;
    (s.adopted = s.adopted || []).push(key);
    if (s.adopted.length > 40) s.adopted.shift();
    return newCat(s, a.breed, a.coat, a.name, a.species, a.sex);
  };
  P.buy = function (s, breed, coat, species, sex) {
    species = species || 'cat';
    if (species === 'leopard' && !(s.petSecrets && s.petSecrets.leopard)) return null;
    const br = breedDef(species, breed);
    const price = br && (br.price || 150);
    if (!br || s.pets.length >= MAX || s.money < price) return null;
    s.money -= price;
    return newCat(s, breed, coat, null, species, sex);
  };
  // the secret code (case and spaces don't matter)
  P.redeem = function (s, code) {
    P.ensure(s);
    const k = String(code || '').toLowerCase().replace(/[^a-z]/g, '');
    if (k === P.SECRET) { const was = s.petSecrets.leopard; s.petSecrets.leopard = true; return was ? 'again' : 'leopard'; }
    return null;
  };

  // ---------------------------------------------------------------- breeding
  // two happy grown-up pets of the same kind, a girl and a boy, can have a baby once a day. Same breed:
  // a purebred baby with one parent's coat. Different breeds: a crossbreed that mixes their looks.
  P.BREED_WAIT = 300; // seconds until the baby arrives
  P.canBreed = (s, c) => !P.isBaby(s, c) && mood(c) >= 0.6 && !c.preg && !(c.lastBred != null && day(s) - c.lastBred < 1);
  P.mates = (s, c) => (s.pets || []).filter((o) => o !== c && speciesOf(o) === speciesOf(c) && o.sex !== c.sex && P.canBreed(s, o));
  P.breed = function (s, a, b) {
    if (!a || !b || a === b || speciesOf(a) !== speciesOf(b) || a.sex === b.sex) return 'pair';
    if (!P.canBreed(s, a) || !P.canBreed(s, b)) return 'mood';
    if (s.pets.length + s.pets.filter((x) => x.preg).length >= MAX) return 'full';
    const mum = a.sex === 'f' ? a : b, dad = mum === a ? b : a;
    mum.preg = { t: P.BREED_WAIT, dad: dad.id, dadInfo: P.info(dad), dadBreed: dad.breed, dadCoat: dad.coat, dadMix: dad.mix || null };
    a.lastBred = b.lastBred = day(s);
    hearts(a, 4); hearts(b, 4);
    return 'ok';
  };
  const pickOf = (x, y) => (Math.random() < 0.5 ? x : y);
  function birth(s, mum) {
    const pg = mum.preg; mum.preg = null;
    if (s.pets.length >= MAX) return null;
    const sp = speciesOf(mum), A = P.info(mum), B = pg.dadInfo;
    const same = !A.mixed && !B.mixed && mum.breed === pg.dadBreed;
    const baby = newCat(s, mum.breed, mum.coat, null, sp);
    baby.babyDay = day(s); baby.mum = mum.id; baby.dad = pg.dad;
    baby.x = mum.x + 10; baby.y = mum.y;
    if (same) { baby.coat = pickOf(mum.coat, pg.dadCoat) || 0; }
    else {
      // a crossbreed: each trait from one parent, the coat colour a blend or one parent's
      const ca = A.coat, cb = B.coat, main = pickOf(ca, cb), other = main === ca ? cb : ca;
      const r = Math.random();
      const base = r < 0.4 ? mix(ca[1], cb[1], 0.5) : main[1];
      const coat = ['Mixed', base, main[2], r < 0.7 ? main[3] : other[3], pickOf(ca[4], cb[4])];
      const traits = {};
      for (const k of ['fur', 'ears', 'size', 'snout', 'tail', 'long']) traits[k] = pickOf(A[k], B[k]);
      if (sp === 'dog' && A.size !== B.size && Math.random() < 0.5) traits.size = { s: 'm', m: Math.random() < 0.5 ? 's' : 'l', l: 'm', xl: 'l' }[pickOf(A.size, B.size)] || 'm';
      const nm = (i) => (i.mixed ? i.name.split(' × ')[0] : i.name);
      baby.mix = { name: nm(A) === nm(B) ? nm(A) + ' mix' : `${nm(A)} × ${nm(B)}`, traits, coat };
    }
    return baby;
  }
  P.buyFood = function (s, id) { const f = foodById[id]; if (!f || s.money < f.price) return false; s.money -= f.price; s.petStock.food[id] = (s.petStock.food[id] || 0) + f.pack; return true; };
  P.buyToy = function (s, id) { const t = toyById[id]; if (!t || s.money < t.price || s.petStock.toys[id]) return false; s.money -= t.price; s.petStock.toys[id] = 1; return true; };
  P.buyFurn = function (s, id) {
    const f = P.FURN.find((x) => x.id === id);
    if (!f || s.money < f.price || s.player.carry) return false;
    s.money -= f.price;
    const d = { id: G.uid(), kind: id, x: -100, y: -100, carried: true };
    if (id === 'catbowl') d.food = 0;
    s.decor.push(d);
    s.player.carry = { t: 'd', id: d.id, refund: f.price };
    return true;
  };
  P.rehome = function (s, c) { s.pets = s.pets.filter((x) => x !== c); };

  // ---------------------------------------------------------------- caring
  const bubble = (c, text) => G.render.sayAt && G.render.sayAt(c.x, c.y - 26, text);
  function hearts(c, n) { c.fx = { kind: 'heart', t: 1.6, n: n || 3 }; }
  P.feed = function (s, c, id) {
    const f = foodById[id];
    if (!f || !(s.petStock.food[id] > 0)) { G.toast('No ' + (f ? f.name.toLowerCase() : 'food') + ' left. Buy more in the 🐱 Pets tab.', 'bad'); return false; }
    if (!eats(c, f)) { bubble(c, speciesOf(c) === 'leopard' ? 'Only meat, please.' : 'Not my food!'); return false; }
    s.petStock.food[id]--;
    c.hunger = Math.min(1, c.hunger + f.hunger); c.love = Math.min(1, c.love + (f.love || 0)); c.fun = Math.min(1, c.fun + (f.fun || 0));
    c.act = 'eat'; c.t = 2.5; c.fx = { kind: 'food', t: 2.5, icon: f.icon };
    G.audio.sfx(P.SPECIES[speciesOf(c)].sound);
    bubble(c, id === 'treat' || id === 'chew' ? 'Nom!' : 'Munch munch');
    return true;
  };
  P.play = function (s, c, id) {
    const t = toyById[id];
    if (!t || !s.petStock.toys[id] || !eats(c, t)) return false;
    if (c.hunger < 0.15) { bubble(c, 'Too hungry to play...'); G.audio.sfx(P.SPECIES[speciesOf(c)].sound); return false; }
    c.fun = Math.min(1, c.fun + t.fun); c.love = Math.min(1, c.love + 0.08); c.hunger = Math.max(0, c.hunger - 0.04);
    c.act = 'play'; c.t = 3.5; c.toy = id; c.fx = { kind: 'toy', t: 3.5, icon: t.icon };
    G.audio.sfx('squeak');
    return true;
  };
  P.pet = function (s, c) {
    const now = performance.now();
    if (c.act === 'sleep') { c.act = 'sit'; c.t = 2; bubble(c, '*yawn*'); }
    c.love = Math.min(1, c.love + (now - (c.lastPet || 0) > 4000 ? 0.15 : 0.03)); c.lastPet = now;
    hearts(c, 3);
    G.audio.sfx(speciesOf(c) === 'dog' ? 'woof' : speciesOf(c) === 'leopard' ? 'chuff' : 'purr');
    if (c.act !== 'eat' && c.act !== 'play') { c.act = 'sit'; c.t = 2.5; }
  };
  P.menu = function (s, c) {
    const out = [['', `<b>${G.esc(c.name)}</b> ${c.sex === 'f' ? '♀' : '♂'} <small>${G.esc(P.label(s, c))} · ${moodWord(c)}</small>`], ['pet', '🤚 Pet']];
    for (const t of P.TOYS) if (s.petStock.toys[t.id] && eats(c, t)) out.push(['play:' + t.id, `${t.icon} Play: ${t.name.toLowerCase()}`]);
    for (const f of P.FOOD) if (s.petStock.food[f.id] > 0 && eats(c, f)) out.push(['feed:' + f.id, `${f.icon} Feed ${f.name.toLowerCase()} (${s.petStock.food[f.id]})`]);
    if (out.length === 2) out.push(['shop', '🛒 Buy food and toys']);
    out.push(c.walk ? ['stopwalk', '🏠 Stop the walk'] : ['walk', '🦮 Take for a walk']);
    out.push(['rename', '✏️ Rename']);
    return out;
  };
  P.action = function (s, c, a) {
    const [k, id] = a.split(':');
    if (k === 'pet') P.pet(s, c);
    else if (k === 'play') P.play(s, c, id);
    else if (k === 'feed') P.feed(s, c, id);
    else if (k === 'shop') { G.ui.tab = 'pets'; }
    else if (k === 'rename') renameModal(c);
    else if (k === 'walk') { c.walk = true; c.walkWhere = s.player.where; c.path = null; c.act = 'sit'; G.audio.sfx(P.SPECIES[speciesOf(c)].sound); c.walkWhere = null; G.toast(`${G.esc(c.name)} is coming for a walk. Head out through the front gate to explore the neighbourhood.`); }
    else if (k === 'stopwalk') { c.walk = false; c.fetch = null; G.toast(`${G.esc(c.name)} will potter about at home again.`); if (s.player.where !== 'in') { const w = G.world.get(s); G.world.raw(w, () => indoors(s, w, c)); } }
    G.ui.dirty = true;
  };
  function renameModal(c) {
    G.modal(`<h2>Rename ${G.esc(c.name)}</h2><input id="petName" maxlength="16" value="${G.esc(c.name)}"><div class="row end"><button class="btn ghost" data-act="mclose">Cancel</button><button class="btn" data-act="petname" data-id="${c.id}">Save</button></div>`);
    setTimeout(() => { const i = document.getElementById('petName'); if (i) { i.focus(); i.select(); } }, 30);
  }

  // ---------------------------------------------------------------- behaviour
  const FLOOR = G.TILES.FLOOR;
  function walkable(s, w, px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) return false;
    const t = G.world.tile(w, tx, ty);
    if (t !== FLOOR && t !== G.TILES.DOOR) return false;
    if (t === G.TILES.DOOR && (ty === w.H - 1 || ty === 0 || tx === 0 || tx === w.W - 1)) return false; // stay indoors
    return !G.world.objectAtPt(s, px / T, py / T);
  }
  function onFloor(w, px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) return false;
    const t = G.world.tile(w, tx, ty); return t === FLOOR || t === G.TILES.DOOR;
  }
  function indoors(s, w, c) {
    const tx = Math.max(0, Math.min(w.W - 1, Math.floor(c.x / T))), ty = Math.max(0, Math.min(w.H - 1, Math.floor((c.y - 3) / T)));
    for (let r = 0; r < Math.max(w.W, w.H); r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = (tx + dx + 0.5) * T, y = (ty + dy + 0.5) * T + 6;
      if (walkable(s, w, x, y - 3)) { c.x = x; c.y = y; c.path = null; c.act = 'sit'; c.t = 1; return; }
    }
  }
  function lineOk(s, w, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6); for (let i = 1; i <= n; i++) if (!walkable(s, w, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false; return true; }
  // tile path (breadth first) to a spot, then walk it point by point
  function pathTo(s, w, c, gx, gy) {
    const W = w.W, H = w.H, sx = Math.floor(c.x / T), sy = Math.floor((c.y - 3) / T), ex = Math.floor(gx / T), ey = Math.floor(gy / T);
    if (sx === ex && sy === ey) return [[gx, gy]];
    // pets stay indoors: no path to (or from) a spot outside the building, e.g. you out in the garden.
    // (an index off the grid used to send the walk-back loop below round forever and freeze the game)
    const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    if (!inside(sx, sy) || !inside(ex, ey)) return null;
    const prev = new Int32Array(W * H).fill(-1), q = [sy * W + sx];
    prev[sy * W + sx] = sy * W + sx;
    const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ((x === ex && y === ey) || walkable(s, w, x * T + T / 2, y * T + T / 2));
    for (let qi = 0; qi < q.length && qi < 4000; qi++) {
      const cur = q[qi], cx = cur % W, cy = (cur / W) | 0;
      if (cx === ex && cy === ey) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (ok(nx, ny) && prev[ny * W + nx] < 0) { prev[ny * W + nx] = cur; q.push(ny * W + nx); } }
    }
    if (prev[ey * W + ex] < 0) return null;
    const pts = [[gx, gy]];
    for (let cur = prev[ey * W + ex], n = 0; cur !== sy * W + sx && cur >= 0 && n < W * H; cur = prev[cur], n++) pts.unshift([(cur % W) * T + T / 2, ((cur / W) | 0) * T + T / 2 + 6]);
    return pts;
  }
  function nearestDecor(s, c, kind, filter) {
    let best = null, bd = 1e9;
    for (const d of s.decor) if (d.kind === kind && d.x != null && !d.carried && d.x >= 0 && (!filter || filter(d))) { const dd = Math.hypot(d.x * T - c.x, d.y * T - c.y); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
  function goTo(s, w, c, x, y, then, onIt) {
    const path = pathTo(s, w, c, x, y);
    if (!path) return false;
    c.path = path; c.then = then; c.onIt = !!onIt; c.act = 'walk';
    return true;
  }
  function decide(s, w, c) {
    c.target = null; c.onIt = false;
    const night = G.isNight(s), r = Math.random();
    const sp = speciesOf(c);
    if (c.hunger < 0.35) {
      const bowl = sp !== 'leopard' && nearestDecor(s, c, 'catbowl', (d) => d.food > 0);
      if (bowl && goTo(s, w, c, (bowl.x + 0.5) * T, (bowl.y + 1) * T + 6, { act: 'eatbowl', id: bowl.id })) return;
      if (r < 0.3) { c.act = 'sit'; c.t = 3; bubble(c, sp === 'dog' ? 'Woof! (I\'m hungry)' : sp === 'leopard' ? '*chuff* (meat, please)' : 'Meow! (I\'m hungry)'); G.audio.sfx(P.SPECIES[sp].sound); return; }
    }
    if ((night ? r < 0.45 : r < 0.18)) {
      const bed = nearestDecor(s, c, 'catbed', (d) => !s.pets.some((o) => o !== c && o.on === d.id));
      if (bed && goTo(s, w, c, (bed.x + 0.5) * T, (bed.y + 0.75) * T, { act: 'sleep', id: bed.id }, true)) return;
      c.act = 'sleep'; c.t = 15 + Math.random() * 20; return;
    }
    if (r < 0.35 && sp !== 'dog') {
      const kind = Math.random() < 0.5 ? 'cattree' : 'scratcher';
      const d = nearestDecor(s, c, kind);
      if (d && goTo(s, w, c, (d.x + 0.5) * T, kind === 'cattree' ? (d.y + 0.7) * T : (d.y + 1) * T + 6, { act: kind === 'cattree' ? 'perch' : 'scratch', id: d.id }, kind === 'cattree')) return;
    }
    if (r < (sp === 'dog' ? 0.75 : 0.55) && c.love > (sp === 'dog' ? 0.3 : 0.5)) { // come and say hello (dogs love to follow you)
      const p = s.player;
      if (goTo(s, w, c, p.x + (Math.random() < 0.5 ? -22 : 22), p.y, { act: 'sit' })) return;
    }
    if (r < 0.75) { c.act = 'sit'; c.t = 3 + Math.random() * 6; if (Math.random() < 0.3) c.groom = true; return; }
    for (let k = 0; k < 14; k++) {
      const nx = c.x + (Math.random() - 0.5) * 200, ny = c.y + (Math.random() - 0.5) * 150;
      if (walkable(s, w, nx, ny) && lineOk(s, w, c.x, c.y, nx, ny)) { c.path = [[nx, ny]]; c.then = { act: 'sit' }; c.act = 'walk'; return; }
    }
    c.act = 'sit'; c.t = 2;
  }
  function arrive(s, c) {
    const th = c.then || { act: 'sit' };
    c.on = th.id && c.onIt ? th.id : null;
    if (th.act === 'eatbowl') {
      const b = s.decor.find((d) => d.id === th.id);
      if (b && b.food > 0) { b.food--; c.hunger = Math.min(1, c.hunger + 0.5); c.act = 'eat'; c.t = 3; c.fx = { kind: 'food', t: 3, icon: '🥣' }; return; }
      c.act = 'sit'; c.t = 2; return;
    }
    if (th.act === 'sleep') { c.act = 'sleep'; c.t = 20 + Math.random() * 30; return; }
    if (th.act === 'perch') { c.act = 'sit'; c.t = 6 + Math.random() * 8; c.fun = Math.min(1, c.fun + 0.1); return; }
    if (th.act === 'scratch') { c.act = 'play'; c.t = 3; c.toy = null; c.fun = Math.min(1, c.fun + 0.12); c.fx = { kind: 'toy', t: 2.5, icon: '✨' }; return; }
    c.act = 'sit'; c.t = 2 + Math.random() * 4;
  }
  // wants drift down slowly: a full cat gets hungry in about 25 minutes of play
  function needs(c, dt, asleep) {
    c.hunger = Math.max(0, c.hunger - dt / 1500);
    c.fun = Math.max(0, c.fun - dt / (asleep ? 2400 : 1100));
    c.love = Math.max(0, c.love - dt / 2000);
    if (asleep) c.love = Math.min(1, c.love + dt / 900);
  }
  P.update = function (s, dt) {
    if (!s.pets || !s.pets.length) return;
    const w = G.world.get(s);
    let walking = 0;
    G.world.raw(w, () => {
      for (const c of s.pets) {
        if (c.site !== s.siteId) { c.site = s.siteId; c.x = s.player.x; c.y = s.player.y; c.act = 'sit'; c.t = 1; c.path = null; }
        // on a walk: trot along after you, out in the garden and the neighbourhood
        if (c.walk && G.town) {
          const wh = s.player.where;
          if (c.walkWhere !== wh) { c.walkWhere = wh; c.x = s.player.x - 16 - walking * 14; c.y = s.player.y + 2; c.path = null; c.fetch = null; }
          if (wh !== 'in') {
            needs(c, dt, false); if (c.fx) { c.fx.t -= dt; if (c.fx.t <= 0) c.fx = null; }
            G.town.followPet(s, c, dt, walking++); continue;
          }
        }
        // a pet that ended up outside the house (older versions could put it there) goes back in
        if (!onFloor(w, c.x, c.y - 3)) indoors(s, w, c);
        needs(c, dt, c.act === 'sleep');
        if (c.preg && (c.preg.t -= dt) <= 0) {
          const b = birth(s, c);
          if (b) { G.toast(`${P.SPECIES[speciesOf(c)].icon} ${G.esc(c.name)} had a baby: say hello to ${G.esc(b.name)}, a ${G.esc(P.info(b).name)} ${b.sex === 'f' ? 'girl' : 'boy'}!`, 'good'); G.audio.sfx(P.SPECIES[speciesOf(c)].sound); hearts(b, 4); G.ui.dirty = true; }
        }
        if (c.fx) { c.fx.t -= dt; if (c.fx.t <= 0) c.fx = null; }
        if (c.act === 'walk' && c.path && c.path.length) {
          const [tx, ty] = c.path[0], dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy), sp = (c.hunger < 0.35 ? 1.3 : 1) * P.SPECIES[speciesOf(c)].speed * (P.isBaby(s, c) ? 0.8 : 1) * dt;
          if (d <= sp) { c.x = tx; c.y = ty; c.path.shift(); if (!c.path.length) arrive(s, c); }
          else { c.x += (dx / d) * sp; c.y += (dy / d) * sp; if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 'right' : 'left'; c.walkD = (c.walkD || 0) + sp; }
          continue;
        }
        c.t -= dt;
        if (c.t <= 0) { c.groom = false; c.on = null; c.toy = null; decide(s, w, c); }
      }
    });
  };
  // time away: the bowls feed them, and they doze a lot
  P.catchUp = function (s, sec) {
    if (!s.pets) return;
    for (const c of s.pets) {
      needs(c, sec * 0.5, true);
      if (speciesOf(c) !== 'leopard') for (const b of s.decor) if (b.kind === 'catbowl' && b.food > 0 && c.hunger < 0.5) { b.food--; c.hunger = Math.min(1, c.hunger + 0.5); }
      if (c.preg) c.preg.t = Math.min(c.preg.t, 1);
    }
  };
  P.at = function (s, px, py) {
    for (const c of s.pets || []) { const k = drawScale(c); if (c.site === s.siteId && Math.abs(px - c.x) < 13 * k && py > c.y - 20 * k && py < c.y + 3) return c; }
    return null;
  };

  // ---------------------------------------------------------------- sprites
  // coat colour at a pixel: x,y in the sprite, part of the body, the cat's coat
  const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function coatCol(coat, part, x, y, seed) {
    const [, base, pat, c2] = coat;
    const WHITE = '#f6f2ea';
    switch (pat) {
      case 'tabby': return (part === 'body' || part === 'tail') && (x + (y >> 1)) % 3 === 0 ? c2 : part === 'head' && y <= 3 && x % 2 === 0 ? c2 : base;
      case 'mackerel': return (part === 'body' || part === 'tail' || part === 'leg') && x % 3 === 0 ? c2 : part === 'head' && y <= 3 && x % 2 ? c2 : base;
      case 'spotted': return part === 'body' && hash(x >> 1, y >> 1, seed) < 0.3 ? c2 : part === 'tail' && x % 3 === 0 ? c2 : base;
      case 'ticked': return hash(x, y, seed) < 0.3 ? c2 : base;
      case 'point': return part === 'leg' || part === 'tail' || part === 'ear' || part === 'mask' ? c2 : base;
      case 'mitted': return part === 'paw' ? WHITE : part === 'leg' || part === 'tail' || part === 'ear' || part === 'mask' ? c2 : base;
      case 'bicolor': return part === 'belly' || part === 'paw' || part === 'chest' || part === 'mask' ? c2 : base;
      case 'tuxedo': return part === 'belly' || part === 'paw' || part === 'chest' ? c2 : base;
      case 'calico': { if (part === 'belly' || part === 'paw' || part === 'chest') return base; const h = hash(x >> 2, y >> 1, seed); return h < 0.33 ? c2 : h < 0.55 ? '#2e2a33' : base; }
      case 'tortie': return hash(x >> 1, y, seed) < 0.45 ? c2 : base;
      case 'smoke': return part === 'belly' || part === 'chest' ? c2 : base;
      case 'rosette': { // snow leopard: open rings of dark spots, a pale belly
        if (part === 'belly' || part === 'chest') return '#f6f4ee';
        if (part === 'tail') return x % 3 === 0 ? c2 : base;
        const h = hash(x >> 1, y >> 1, seed), hr = hash((x + 1) >> 1, (y + 1) >> 1, seed + 3);
        if (part === 'head') return h < 0.16 ? c2 : base;
        return h < 0.22 && hr > 0.3 ? c2 : base;
      }
      default: return base;
    }
  }
  // poses on a 24x20 canvas, cat facing right. Every pixel is tagged with a body part.
  // Chibi proportions: a big round head with large shiny eyes, a small chubby body and stubby legs.
  function poseMap(pose, frame, br) {
    const W = 24, H = 20, m = new Array(W * H).fill(null);
    const set = (x, y, p) => { if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = p; };
    const rect = (x, y, w, h, p) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, p); };
    const blob = (x, y, w, h, p) => { rect(x + 1, y, w - 2, h, p); rect(x, y + 1, w, h - 2, p); };
    const fluffy = br.fur === 'long' ? 1 : 0;
    const ears = (hx, hy) => {
      const e = br.ears;
      if (e === 'fold') { rect(hx + 1, hy, 3, 1, 'ear'); rect(hx + 7, hy, 3, 1, 'ear'); set(hx + 1, hy + 1, 'ear'); set(hx + 9, hy + 1, 'ear'); return; }
      const h = e === 'small' || e === 'round' ? 2 : e === 'huge' ? 4 : e === 'big' ? 3 : 3;
      for (let k = 0; k < h; k++) {
        const w = Math.max(1, h - k + (e === 'huge' ? 1 : 0));
        rect(hx + 1, hy - k, w, 1, 'ear'); rect(hx + 10 - w, hy - k, w, 1, 'ear');
      }
      if (h >= 3) { set(hx + 2, hy, 'earIn'); set(hx + 8, hy, 'earIn'); if (h >= 4) { set(hx + 2, hy - 1, 'earIn'); set(hx + 8, hy - 1, 'earIn'); } }
      if (e === 'tufted') { set(hx + 1, hy - h, 'ear'); set(hx + 9, hy - h, 'ear'); }
    };
    // big round head (11x9), drawn three-quarter so both eyes show
    const head = (hx, hy, closed) => {
      ears(hx, hy);
      blob(hx, hy + 1, 11, 9, 'head');
      if (fluffy) { set(hx - 1, hy + 5, 'head'); set(hx - 1, hy + 6, 'head'); set(hx + 11, hy + 5, 'head'); set(hx + 11, hy + 6, 'head'); rect(hx + 2, hy + 10, 7, 1, 'chest'); }
      rect(hx + 3, hy + 6, 6, 3, 'mask');
      if (closed) { rect(hx + 2, hy + 5, 2, 1, 'lid'); rect(hx + 7, hy + 5, 2, 1, 'lid'); set(hx + 2, hy + 4, 'lid'); set(hx + 8, hy + 4, 'lid'); }
      else {
        // 2x3 eyes: a white sparkle on top, coloured iris, dark bottom
        for (const ex of [hx + 2, hx + 7]) { set(ex, hy + 4, 'shine'); set(ex + 1, hy + 4, 'pupil'); set(ex, hy + 5, 'eye'); set(ex + 1, hy + 5, 'pupil'); set(ex, hy + 6, 'pupil'); set(ex + 1, hy + 6, 'eye'); }
      }
      set(hx + 1, hy + 7, 'blush'); set(hx + 9, hy + 7, 'blush');
      set(hx + 5, hy + 6, 'nose'); set(hx + 4, hy + 7, 'mouth'); set(hx + 6, hy + 7, 'mouth');
    };
    const tail = (x, y, up) => { const tw = fluffy ? 2 : 1; for (let k = 0; k < 5; k++) rect(x - (k > 2 ? 1 : 0), y - k, tw + (k === 4 ? 1 : 0), 1, 'tail'); if (up) set(x, y - 5, 'tail'); };
    if (pose === 'walk' || pose === 'pounce') {
      const pounce = pose === 'pounce', bob = frame % 2 === 1 ? 1 : 0;
      const by = 12 - bob - (pounce ? 2 : 0);
      blob(3, by, 11, 5 + fluffy, 'body'); rect(6, by + 4 + fluffy, 6, 1, 'belly');
      const sw = [0, 1, 0, -1][frame % 4];
      const leg = (x, dx, front) => { const y0 = by + 4, len = Math.max(1, 19 - y0 - (pounce && front ? 2 : 0)); rect(x + dx, y0, 2, len, 'leg'); rect(x + dx, y0 + len - 1, 2, 1, 'paw'); };
      leg(4, -sw, false); leg(7, sw, false); leg(10, sw, true); leg(12, -sw, true);
      tail(3, by + 1, true);
      head(11, by - 9 - (pounce ? 1 : 0), false);
    } else if (pose === 'sit') {
      blob(6, 11, 10, 8, 'body'); rect(9, 12, 5, 6, 'chest'); rect(6, 18, 11, 1, 'body');
      rect(9, 17, 2, 2, 'paw'); rect(12, 17, 2, 2, 'paw');
      const tw = fluffy ? 2 : 1; rect(3, 18, 5, tw, 'tail'); rect(3, 15 + (frame % 2), 1, 3, 'tail');
      head(6, 2, false);
    } else if (pose === 'sleep') {
      blob(3, 12, 15, 7, 'body'); rect(5, 18, 11, 1, 'belly');
      rect(2, 16, 9, fluffy ? 2 : 1, 'tail'); rect(1, 14, 2, 3, 'tail');
      head(11, 6 + (frame % 2), true);
    } else if (pose === 'groom') {
      blob(6, 11, 10, 8, 'body'); rect(9, 12, 5, 6, 'chest'); rect(6, 18, 11, 1, 'body');
      rect(14, 8 + (frame % 2), 2, 5, 'leg'); rect(14, 7 + (frame % 2), 2, 1, 'paw'); rect(9, 17, 2, 2, 'paw');
      rect(3, 18, 5, 1, 'tail');
      head(6, 2 + (frame % 2), true);
    }
    return { W, H, m };
  }
  P.sprite = function (c, pose, frame) {
    if (speciesOf(c) === 'dog') return dogSprite(c, pose, frame);
    const I = P.info(c), br = I, coat = I.coat;
    const seed = parseInt(String(c.id).slice(-4), 36) || 7;
    const key = `cat-${speciesOf(c)}-${c.mix ? c.id : c.breed + '-' + c.coat}-${seed % 97}-${pose}-${frame}`;
    return make(key, 24, 20, (ctx) => {
      const { W, H, m } = poseMap(pose, frame, br);
      const eye = coat[4];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const part = m[y * W + x]; if (!part) continue;
        let col;
        if (part === 'eye') col = eye;
        else if (part === 'pupil') col = '#1b1525';
        else if (part === 'shine') col = '#ffffff';
        else if (part === 'blush') col = mix(coatCol(coat, 'head', x, y, seed), '#ff6f91', 0.55);
        else if (part === 'nose') col = br.fur === 'none' ? '#c97a7a' : '#e88a9a';
        else if (part === 'mouth') col = shade(coatCol(coat, 'mask', x, y, seed), -0.45);
        else if (part === 'lid') col = '#3a2433';
        else if (part === 'earIn') col = '#f2a7b5';
        else {
          col = coatCol(coat, part, x, y, seed);
          // light from above: top rows brighter, underside darker
          const up = m[(y - 1) * W + x], dn = m[(y + 1) * W + x];
          if (!up && y > 0) col = shade(col, 0.18);
          else if (!dn || y === H - 1) col = shade(col, -0.18);
          if (br.fur === 'curly' && (x + y) % 3 === 0 && part === 'body') col = shade(col, -0.12);
          if (br.fur === 'none' && part === 'body' && y % 3 === 0) col = shade(col, -0.08);
          if (br.fur === 'long' && part !== 'head' && hash(x, y, 3) < 0.18) col = shade(col, 0.1);
        }
        ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
      }
      // whiskers
    }, '#2a1d24');
  };
  // little icon for cards: sitting cat
  const thumb = {};
  P.thumb = function (breed, coat, id, species, mixPet) {
    const k = (species || 'cat') + breed + coat + (id || '');
    if (!thumb[k]) thumb[k] = P.sprite(mixPet || { id: id || 'x', breed, coat, species: species || 'cat' }, 'sit', 0).cv.toDataURL();
    return thumb[k];
  };
  const thumbOf = (c) => P.thumb(c.breed, c.coat, c.id, speciesOf(c), c);

  // ---------------------------------------------------------------- dog sprites
  // dog coat colour at a pixel
  function dogCol(coat, part, x, y, seed) {
    const [, base, pat, c2] = coat;
    const W = '#f6f2ea', K = '#2c2930';
    switch (pat) {
      case 'saddle': return part === 'back' || part === 'tail' ? c2 : base;
      case 'points': return part === 'muzzle' || part === 'brow' || part === 'paw' || part === 'chest' || part === 'legLo' ? c2 : base;
      case 'bicolor': return part === 'chest' || part === 'belly' || part === 'paw' || part === 'blaze' || part === 'muzzle' ? c2 : base;
      case 'tricolor': return part === 'back' || part === 'tail' ? K : part === 'chest' || part === 'belly' || part === 'paw' || part === 'blaze' || part === 'muzzle' ? c2 : base;
      case 'mask': return part === 'muzzle' || part === 'ear' ? c2 : base;
      case 'husky': return part === 'chest' || part === 'belly' || part === 'paw' || part === 'legLo' || part === 'muzzle' || part === 'cheek' || part === 'blaze' ? c2 : base;
      case 'merle': { if (part === 'muzzle' || part === 'paw') return base; const h = hash(x >> 1, y >> 1, seed); return h < 0.2 ? K : h < 0.45 ? c2 : base; }
      case 'brindle': return (part === 'body' || part === 'back' || part === 'leg' || part === 'legLo') && (x + y) % 3 === 0 ? c2 : base;
      case 'patches': return (part === 'ear' || ((part === 'head' || part === 'brow') && x < 20 && y < 9)) || ((part === 'back' || part === 'body') && hash(x >> 2, y >> 2, seed) < 0.35) ? c2 : base;
      default: return base;
    }
  }
  const DOG_SIZE = { s: { bw: 10, bh: 5, leg: 3 }, m: { bw: 12, bh: 6, leg: 4 }, l: { bw: 14, bh: 7, leg: 5 }, xl: { bw: 15, bh: 7, leg: 7 } };
  // poses on a 32x26 canvas, dog facing right, every pixel tagged with a body part
  function dogMap(pose, frame, I) {
    const W = 32, H = 26, m = new Array(W * H).fill(null), GY = H - 1;
    const set = (x, y, p) => { if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = p; };
    const rect = (x, y, w, h, p) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, p); };
    const blob = (x, y, w, h, p) => { rect(x + 1, y, w - 2, h, p); rect(x, y + 1, w, h - 2, p); };
    const S0 = DOG_SIZE[I.size] || DOG_SIZE.m, bw = S0.bw + (I.long ? 5 : 0), bh = S0.bh, leg = I.long ? 2 : S0.leg;
    const fluffy = I.fur === 'long' || I.fur === 'curly';
    const head = (hx, hy, closed, low) => {
      // ears behind the head first
      const e = I.ears;
      if (e === 'floppy') { rect(hx, hy, 3, 2, 'ear'); rect(hx - 1, hy + 2, 3, 4, 'ear'); }
      else if (e === 'long') { rect(hx, hy, 3, 2, 'ear'); rect(hx - 1, hy + 2, 3, 7, 'ear'); }
      if (e === 'up' || e === 'bat' || e === 'tip') {
        const h = e === 'bat' ? 4 : 3;
        for (let k = 0; k < h; k++) { const w = Math.max(1, (e === 'bat' ? 4 : 3) - k); rect(hx + 1, hy - k, w, 1, 'ear'); rect(hx + 8 - w, hy - k, w, 1, 'ear'); }
        if (e === 'tip') { set(hx + 2, hy - 3, null); set(hx + 6, hy - 3, null); set(hx + 3, hy - 1, 'ear'); set(hx + 5, hy - 1, 'ear'); }
      }
      blob(hx, hy + 1, 9, 8, 'head');
      if (fluffy) { set(hx - 1, hy + 5, 'cheek'); set(hx + 9, hy + 5, 'cheek'); }
      rect(hx + 3, hy + 1, 2, 2, 'blaze');
      if (e === 'fold') { rect(hx + 1, hy, 3, 2, 'ear'); rect(hx + 5, hy, 3, 2, 'ear'); }
      if (e === 'rose') { rect(hx, hy + 1, 2, 2, 'ear'); rect(hx + 7, hy + 1, 2, 2, 'ear'); }
      // muzzle and nose
      const sn = I.snout;
      let nx, ny = hy + 5;
      if (sn === 'long') { rect(hx + 7, hy + 5, 5, 3, 'muzzle'); nx = hx + 11; }
      else if (sn === 'short') { rect(hx + 7, hy + 5, 3, 3, 'muzzle'); nx = hx + 9; }
      else { rect(hx + 4, hy + 6, 5, 3, 'muzzle'); nx = hx + 7; ny = hy + 6; }
      set(nx, ny, 'nose'); set(nx - 1, ny, 'nose');
      if (sn !== 'flat') rect(hx + 8, hy + 7, nx - hx - 8, 1, 'mouth');
      else set(hx + 6, hy + 8, 'mouth');
      if (!closed && low !== 'eat' && sn !== 'flat') set(nx - 2, hy + 8, 'tongue');
      // eyes, brows, blush
      const ey = hy + 3;
      for (const ex of [hx + 2, hx + 5]) {
        if (closed) { rect(ex, ey + 1, 2, 1, 'lid'); continue; }
        set(ex, ey, 'shine'); set(ex + 1, ey, 'pupil'); set(ex, ey + 1, 'pupil'); set(ex + 1, ey + 1, 'eye');
        set(ex, ey - 1, 'brow');
      }
      set(hx + 1, hy + 6, 'blush');
      if (e === 'floppy' || e === 'long') set(hx, hy + 2, 'ear'); // the ear over the head's edge
    };
    const tail = (x, y, f) => {
      const t = I.tail, w = f % 2;
      if (t === 'long') for (let k = 0; k < 5; k++) rect(x - 1 - (k >> 1) - (k > 2 ? w : 0), y - k + 1, 2, 1, 'tail');
      else if (t === 'otter') for (let k = 0; k < 5; k++) rect(x - 1 - k, y + 1 + (k >> 1) - (k > 3 ? w : 0), 2, 2, 'tail');
      else if (t === 'curl') { rect(x, y - 2, 3, 1, 'tail'); rect(x - 1, y - 1 - w, 1, 2, 'tail'); set(x + 2, y - 1, 'tail'); }
      else if (t === 'stub') rect(x - 1, y - w, 2, 2, 'tail');
      else if (t === 'plume') for (let k = 0; k < 5; k++) rect(x - 2 - (k >> 1) - (k > 2 ? w : 0), y - k + 2, 3, 1, 'tail');
      else if (t === 'pom') { for (let k = 0; k < 3; k++) set(x - 1 - (k >> 1), y - k, 'tail'); blob(x - 4 - w, y - 6, 4, 4, 'tail'); }
    };
    const x0 = 4;
    if (pose === 'walk' || pose === 'bow' || pose === 'eat') {
      const bob = pose === 'walk' && frame % 2 === 1 ? 1 : 0;
      const by = GY - leg - bh - bob + 1;
      blob(x0, by, bw, bh, 'body'); rect(x0 + 1, by, bw - 2, 2, 'back'); rect(x0 + 2, by + bh - 1, bw - 4, 1, 'belly'); rect(x0 + bw - 3, by + 2, 3, bh - 2, 'chest');
      const sw = pose === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
      const legAt = (x, dx, front) => { const y0 = by + bh - 1, len = Math.max(1, GY - y0 + 1 - (pose === 'bow' && front ? 2 : 0)); rect(x + dx, y0, 2, len, 'leg'); if (len > 2) rect(x + dx, y0 + len - 2, 2, 1, 'legLo'); rect(x + dx, y0 + len - 1, 2, 1, 'paw'); };
      legAt(x0 + 1, -sw, false); legAt(x0 + 3, sw, false); legAt(x0 + bw - 4, sw, true); legAt(x0 + bw - 2, -sw, true);
      tail(x0, by + 1, pose === 'walk' ? frame : frame * 2);
      const low = pose === 'eat' ? 5 : pose === 'bow' ? 2 : 0;
      head(x0 + bw - 5 + (pose === 'eat' ? 2 : 0), by - 8 + low, false, pose);
    } else if (pose === 'sit') {
      const hb = bh + 3, by = GY - hb + 1;
      blob(x0 + 2, by, bw - 3, hb, 'body'); rect(x0 + 3, by, bw - 5, 2, 'back');
      rect(x0 + bw - 4, by - 1, 4, hb - 1, 'chest');
      rect(x0 + bw - 4, GY - 3, 2, 3, 'leg'); rect(x0 + bw - 2, GY - 3, 2, 3, 'leg'); rect(x0 + bw - 4, GY, 2, 1, 'paw'); rect(x0 + bw - 2, GY, 2, 1, 'paw');
      rect(x0 + 1, GY - 1, 4, 2, 'leg'); rect(x0 + 4, GY, 2, 1, 'paw');
      if (I.tail !== 'stub') rect(x0 - 1, GY - (frame % 2), 3, 1, 'tail');
      head(x0 + bw - 7, by - 9, false, 'sit');
    } else if (pose === 'sleep') {
      const by = GY - bh + 2;
      blob(x0, by, bw + 2, bh - 1, 'body'); rect(x0 + 1, by, bw, 2, 'back');
      rect(x0 + bw, GY, 4, 1, 'paw');
      if (I.tail !== 'stub') rect(x0 - 2, GY - 1, 4, 1, 'tail');
      head(x0 + bw - 3, GY - 9 + (frame % 2), true, 'sleep');
    }
    return { W, H, m };
  }
  function dogSprite(c, pose, frame) {
    const I = P.info(c), coat = I.coat;
    const seed = parseInt(String(c.id).slice(-4), 36) || 7;
    if (pose === 'groom') pose = 'eat';
    if (pose === 'pounce') pose = 'bow';
    const key = `dog-${c.mix ? c.id : c.breed + '-' + c.coat}-${seed % 97}-${pose}-${frame}`;
    return make(key, 32, 26, (ctx) => {
      const { W, H, m } = dogMap(pose, frame, I);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const part = m[y * W + x]; if (!part) continue;
        let col;
        if (part === 'eye') col = coat[4];
        else if (part === 'pupil') col = '#1b1525';
        else if (part === 'shine') col = '#ffffff';
        else if (part === 'nose') col = '#2a2026';
        else if (part === 'mouth') col = shade(dogCol(coat, 'muzzle', x, y, seed), -0.4);
        else if (part === 'tongue') col = '#ff7b9c';
        else if (part === 'lid') col = '#3a2433';
        else if (part === 'blush') col = mix(dogCol(coat, 'head', x, y, seed), '#ff6f91', 0.45);
        else {
          col = dogCol(coat, part, x, y, seed);
          if (part === 'ear' && (I.ears === 'floppy' || I.ears === 'long')) col = shade(col, -0.15);
          const up = m[(y - 1) * W + x], dn = m[(y + 1) * W + x];
          if (!up && y > 0) col = shade(col, 0.16);
          else if (!dn || y === H - 1) col = shade(col, -0.16);
          if (I.fur === 'curly' && (x + y) % 2 === 0) col = shade(col, -0.1);
          if (I.fur === 'wiry' && hash(x, y, 5) < 0.2) col = shade(col, -0.12);
          if (I.fur === 'long' && part !== 'head' && hash(x, y, 3) < 0.18) col = shade(col, 0.1);
        }
        ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
      }
    }, '#2a1d24');
  }
  // how big a pet is drawn: a snow leopard is a bit bigger than a dog (and smaller than you), babies are small
  function drawScale(c) {
    const st = G.state && G.state();
    return (speciesOf(c) === 'leopard' ? 1.5 : 1) * (st && P.isBaby(st, c) ? 0.65 : 1);
  }

  // draw one cat (called by the renderer inside its y-sorted pass)
  P.draw = function (ctx, cam, c, time) {
    let pose = 'sit', frame = Math.floor(time * 1.5) % 2;
    if (c.act === 'walk') { pose = 'walk'; frame = Math.floor((c.walkD || 0) / 5) % 4; }
    else if (c.act === 'sleep') { pose = 'sleep'; frame = Math.floor(time * 0.7) % 2; }
    else if (c.act === 'play') { pose = Math.floor(time * 4) % 2 ? 'pounce' : 'walk'; frame = Math.floor(time * 8) % 4; }
    else if (c.groom || c.act === 'eat') { pose = 'groom'; frame = Math.floor(time * 4) % 2; }
    const sp = P.sprite(c, pose, frame), k = drawScale(c), dog = speciesOf(c) === 'dog';
    const flip = c.dir === 'left';
    const lift = c.on && c.onIt !== false ? (s0(c) ? 10 : 2) : 0;
    const dw = Math.round(sp.cv.width * k), dh = Math.round(sp.cv.height * k);
    const x = Math.round(c.x - (dog ? 17 : 13) * k - cam.x), y = Math.round(c.y - dh - cam.y - lift);
    ctx.fillStyle = 'rgba(20,10,40,0.25)'; ctx.beginPath(); ctx.ellipse(c.x - cam.x, c.y - 1 - cam.y, (dog ? 10 : 8) * k, 3 * k, 0, 0, Math.PI * 2); ctx.fill();
    if (flip) { ctx.save(); ctx.translate(x + dw, y); ctx.scale(-1, 1); ctx.drawImage(sp.cv, 0, 0, dw, dh); ctx.restore(); }
    else ctx.drawImage(sp.cv, x, y, dw, dh);
    if (c.preg) { ctx.font = '9px sans-serif'; ctx.fillText('💞', Math.round(c.x - 4 - cam.x), Math.round(c.y - dh - 4 - cam.y)); }
    // the toy they are playing with
    if (c.act === 'play' && c.toy) {
      const bx = Math.round(c.x + (flip ? -16 : 12) - cam.x + Math.sin(time * 7) * 3), by = Math.round(c.y - 4 - cam.y - Math.abs(Math.sin(time * 6)) * 6);
      const col = { mouse: '#a8a8b8', yarn: '#ff7b9c', feather: '#ffd166', laser: '#ff2a2a', ball: '#c8f04a', rope: '#e9d5a8', squeaky: '#ffd166' }[c.toy] || '#ffffff';
      ctx.fillStyle = col; ctx.fillRect(bx, by, c.toy === 'laser' ? 2 : 4, c.toy === 'laser' ? 2 : 3);
      if (c.toy === 'feather') { ctx.fillStyle = '#8a6a3a'; ctx.fillRect(bx + 4, by - 6, 1, 7); }
    }
    // hearts, zzz, food
    const fx = c.fx;
    if (fx && fx.kind === 'heart') for (let i = 0; i < fx.n; i++) { const ph = ((1.6 - fx.t) * 1.2 + i * 0.3) % 1.6; heart(ctx, Math.round(c.x - cam.x - 6 + i * 6), Math.round(c.y - 24 - cam.y - ph * 10)); }
    if (c.act === 'sleep') { ctx.fillStyle = '#ffffffcc'; ctx.font = '8px monospace'; const ph = (time * 0.6) % 1; ctx.fillText('z', Math.round(c.x + 6 - cam.x + ph * 4), Math.round(c.y - 18 - cam.y - ph * 8)); }
    if (fx && (fx.kind === 'food' || fx.kind === 'toy')) { ctx.font = '10px sans-serif'; ctx.fillText(fx.icon, Math.round(c.x - 5 - cam.x), Math.round(c.y - 22 - cam.y)); }
  };
  const s0 = (c) => { const st = G.state && G.state(); const d = st && st.decor.find((x) => x.id === c.on); return d && d.kind === 'cattree'; };
  function heart(ctx, x, y) { ctx.fillStyle = '#ff5c8a'; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 3, y, 2, 2); ctx.fillRect(x, y + 1, 5, 2); ctx.fillRect(x + 1, y + 3, 3, 1); ctx.fillRect(x + 2, y + 4, 1, 1); }

  // pet furniture sprites
  const decor0 = SP.decor;
  SP.decor = function (kind) {
    const key = 'd-' + kind;
    switch (kind) {
      case 'catbowl': return make(key, 22, 14, (c, R) => { R(2, 6, 18, 6, '#5aa0e8'); R(1, 5, 20, 2, '#7cc0ff'); R(4, 11, 14, 2, '#3a76b8'); R(4, 4, 14, 2, '#c8874a'); R(6, 3, 3, 1, '#a86a33'); R(12, 3, 3, 1, '#a86a33'); R(8, 8, 6, 2, '#ffffff66'); });
      case 'catbed': return make(key, 30, 20, (c, R) => { R(1, 6, 28, 12, '#c96a8a'); R(0, 8, 30, 8, '#e08aa6'); R(4, 9, 22, 6, '#f6d2de'); R(6, 10, 18, 4, '#fbe7ee'); R(1, 17, 28, 2, '#9a4b67'); for (let x = 4; x < 27; x += 5) R(x, 7, 2, 1, '#f6b4c9'); });
      case 'scratcher': return make(key, 22, 40, (c, R) => { R(1, 34, 20, 5, '#b07a52'); R(1, 34, 20, 1, '#d09a6a'); R(7, 4, 8, 31, '#d8b98a'); for (let y = 6; y < 34; y += 2) R(7, y, 8, 1, '#b89a6a'); R(4, 1, 14, 4, '#b07a52'); R(4, 1, 14, 1, '#d09a6a'); R(16, 8, 1, 10, '#ff7b9c'); R(15, 18, 3, 3, '#ff7b9c'); });
      case 'cattree': return make(key, 30, 60, (c, R) => {
        R(2, 54, 26, 5, '#8a6a9a'); R(2, 54, 26, 1, '#a88abb');
        R(6, 14, 5, 41, '#d8b98a'); R(19, 30, 5, 25, '#d8b98a'); for (let y = 16; y < 54; y += 2) { R(6, y, 5, 1, '#b89a6a'); if (y > 30) R(19, y, 5, 1, '#b89a6a'); }
        R(13, 26, 16, 5, '#8a6a9a'); R(13, 26, 16, 1, '#a88abb');
        R(1, 8, 18, 7, '#8a6a9a'); R(1, 8, 18, 2, '#a88abb'); R(4, 4, 12, 5, '#a88abb'); R(5, 5, 10, 3, '#6c4f7c');
        R(24, 31, 1, 8, '#ffd166'); R(23, 39, 3, 3, '#ffd166');
      });
    }
    return decor0(kind);
  };

  // ---------------------------------------------------------------- the Pets tab
  const btn = (act, label, attrs, cls) => `<button class="btn ${cls || ''}" data-act="${act}" ${attrs || ''}>${label}</button>`;
  const buy = (s, act, cost, attrs, label) => `<button class="btn buy" data-act="${act}" ${attrs || ''} ${s.money < cost ? 'disabled' : ''}>${label || G.money(cost)}</button>`;
  const bar = (v, cls) => `<div class="bar ${cls}"><i style="width:${Math.round(v * 100)}%"></i></div>`;
  P.panel = function (s, ui) {
    P.ensure(s);
    const view = ui.petView || 'mine';
    const secret = s.petSecrets.leopard;
    const tabs = [['mine', `🐾 My pets (${s.pets.length})`], ['shop', '🛒 Supplies'], ['adopt', '🏠 Adopt'], ['breeders', '🏅 Breeders']].concat(secret ? [['secret', '❄️ Secret']] : []);
    let h = `<h2>Pets</h2><div class="cats">${tabs.map(([id, l]) => btn('petview', l, `data-id="${id}"`, view === id ? 'small on' : 'small ghost')).join('')}</div>`;
    const bonus = P.payBonus(s), full = s.pets.length >= MAX;
    const sexPick = () => { const sx = ui.petSex || 'f'; return `<div class="row small"><span class="dim">Bring home a</span>${btn('petsex', '♀ Girl', 'data-id="f"', sx === 'f' ? 'tiny on' : 'tiny ghost')}${btn('petsex', '♂ Boy', 'data-id="m"', sx === 'm' ? 'tiny on' : 'tiny ghost')}</div>`; };
    if (view === 'mine') {
      h += `<p class="sub">Happy pets cheer everyone up: <b>+2% job pay</b> each, up to +10%. ${bonus ? `Right now: <b class="good">+${Math.round(bonus * 100)}%</b>.` : ''} Right click a pet (or walk up and press <b>E</b>) to pet, feed or play. A happy girl and boy of the same kind can have a baby once a day; different breeds make a crossbreed.</p>`;
      if (!s.pets.length) h += `<div class="card"><p>No pets yet. Visit the 🏠 shelter to adopt a cat or dog, or a 🏅 breeder for a pedigree.</p>${btn('petview', '🏠 Go to the shelter', 'data-id="adopt"')}</div>`;
      for (const c of s.pets) {
        const I = P.info(c);
        const toys = P.TOYS.filter((t) => s.petStock.toys[t.id] && eats(c, t)), foods = P.FOOD.filter((f) => s.petStock.food[f.id] > 0 && eats(c, f));
        const mates = P.canBreed(s, c) ? P.mates(s, c) : [];
        const breedTxt = c.preg ? `<span class="good small">💞 Expecting a baby in ${G.dur(c.preg.t)}</span>` : P.isBaby(s, c) ? `<span class="dim small">Still a baby: grows up in a day</span>` : mates.length && !full ? `<div class="row wrap small"><span class="dim">💞 Have a baby with:</span>${mates.map((o) => btn('petbreed', `${o.sex === 'f' ? '♀' : '♂'} ${G.esc(o.name)}`, `data-id="${c.id}" data-o="${o.id}"`, 'tiny ghost')).join('')}</div>` : '';
        h += `<div class="card petcard"><div class="row"><img class="petimg" src="${thumbOf(c)}"><span class="grow"><b>${G.esc(c.name)}</b> ${P.sexIcon(c)} <span class="dim small">${G.esc(P.label(s, c))} · ${G.esc(I.coat[0])}</span><br><span class="small">${moodWord(c)}${c.act === 'sleep' ? ' · 💤 napping' : ''}</span></span></div>
          <div class="grid2 small petbars"><span>🍗 Food</span>${bar(c.hunger, c.hunger < 0.3 ? 'red' : '')}<span>🎾 Fun</span>${bar(c.fun, c.fun < 0.3 ? 'red' : 'cool')}<span>💗 Love</span>${bar(c.love, 'love')}</div>
          ${breedTxt}
          <div class="row wrap">${btn('petact', '🤚 Pet', `data-id="${c.id}" data-a="pet"`, 'small')}${foods.map((f) => btn('petact', `${f.icon} ${s.petStock.food[f.id]}`, `data-id="${c.id}" data-a="feed:${f.id}" title="Feed ${f.name.toLowerCase()}"`, 'small ghost')).join('')}${toys.map((t) => btn('petact', t.icon, `data-id="${c.id}" data-a="play:${t.id}" title="Play: ${t.name.toLowerCase()}"`, 'small ghost')).join('')}${btn('petact', '✏️', `data-id="${c.id}" data-a="rename" title="Rename"`, 'small ghost')}${btn('petcall', '📍 Call', `data-id="${c.id}" title="Call them over"`, 'small ghost')}</div>
          ${speciesOf(c) === 'leopard' && !foods.length ? '<div class="warn small">🥩 Snow leopards only eat raw meat: buy some in Supplies.</div>' : ''}</div>`;
      }
      if (s.pets.length) h += `<p class="dim small">You can have up to ${MAX} pets. They come with you when you move building.</p>`;
      h += `<div class="card"><div class="row small"><span class="dim">🔑 Got a code?</span><input id="petCode" maxlength="24" placeholder="Enter a code" style="flex:1;min-width:0"><span></span>${btn('petcode', 'Use', '', 'tiny')}</div></div>`;
    } else if (view === 'shop') {
      const bowls = s.decor.filter((d) => d.kind === 'catbowl');
      const whoTxt = (w) => w.map((k) => P.SPECIES[k].icon).join('');
      h += `<h3>Food</h3>${P.FOOD.filter((f) => !f.who.every((k) => k === 'leopard') || secret).map((f) => `<div class="card"><div class="row"><b>${f.icon} ${f.name}</b><span class="dim small">${whoTxt(f.who.filter((k) => k !== 'leopard' || secret))}</span><span class="grow"></span><span class="dim small">have ${s.petStock.food[f.id] || 0}</span></div><div class="row"><span class="grow dim small">${f.desc}</span>${buy(s, 'petfood', f.price, `data-id="${f.id}"`)}</div></div>`).join('')}`;
      if (bowls.length) h += `<div class="card"><div class="row"><span class="grow">🥣 Bowls: ${bowls.map((b) => `${b.food || 0}/6`).join(', ')} meals</span>${btn('fillbowls', 'Fill bowls', (s.petStock.food.kibble || 0) + (s.petStock.food.wet || 0) + (s.petStock.food.dogfood || 0) ? '' : 'disabled', 'small')}</div><p class="dim small">Uses kibble, then wet food, then dog food. Cats and dogs both eat from bowls.</p></div>`;
      h += `<h3>Toys</h3>${P.TOYS.map((t) => `<div class="card"><div class="row"><b>${t.icon} ${t.name}</b><span class="dim small">${whoTxt(t.who.filter((k) => k !== 'leopard' || secret))}</span><span class="grow"></span>${s.petStock.toys[t.id] ? '<span class="good small">Owned</span>' : buy(s, 'pettoy', t.price, `data-id="${t.id}"`)}</div><div class="dim small">${t.desc}</div></div>`).join('')}`;
      h += `<h3>Pet furniture</h3><p class="sub">Comes in your arms: put it down with <b>F</b> or drag it with the mouse.</p>${P.FURN.map((f) => `<div class="card"><div class="row"><b>${f.icon} ${f.name}</b><span class="grow"></span>${buy(s, 'petfurn', f.price, `data-id="${f.id}" ${s.player.carry ? 'disabled' : ''}`)}</div><div class="dim small">${f.desc}</div></div>`).join('')}`;
    } else if (view === 'adopt') {
      h += `<p class="sub">The Whiskers & Wags rescue has new cats and dogs every in-game day. Adoption fees are small and you give a pet a home.</p>`;
      if (full) h += `<p class="bad small">You already have ${MAX} pets, the most you can look after.</p>`;
      const list = P.shelter(s);
      if (!list.length) h += '<p class="dim">Everyone found a home today. Check back tomorrow!</p>';
      for (const a of list) {
        const br = breedDef(a.species, a.breed), coat = br.coats[a.coat];
        h += `<div class="card petcard"><div class="row"><img class="petimg" src="${P.thumb(a.breed, a.coat, a.key, a.species)}"><span class="grow"><b>${G.esc(a.name)}</b> ${P.sexIcon(a)} <span class="dim small">${P.SPECIES[a.species].icon} ${a.age} yr</span><br><span class="small">${br.name} · ${coat[0]}</span><br><span class="dim small">${a.trait}</span></span>${buy(s, 'adopt', a.fee, `data-id="${a.key}" ${full ? 'disabled' : ''}`, 'Adopt ' + G.money(a.fee))}</div></div>`;
      }
    } else if (view === 'breeders') {
      const kind = ui.petKind || 'cat', list = kind === 'dog' ? P.DOGS : P.BREEDS;
      h += `<div class="row">${btn('petkind', '🐱 Cats', 'data-id="cat"', kind === 'cat' ? 'small on' : 'small ghost')}${btn('petkind', '🐶 Dogs', 'data-id="dog"', kind === 'dog' ? 'small on' : 'small ghost')}</div>
        <p class="sub">Registered breeders for the 20 most common ${kind === 'dog' ? 'dogs' : 'cats'}. Pick a coat and a girl or boy, then bring your ${kind === 'dog' ? 'puppy' : 'kitten'} home.</p>${sexPick()}`;
      const sel = ui.petCoat || {};
      for (const br of list) {
        const ci = sel[br.id] || 0, price = br.price || 150;
        h += `<div class="card petcard"><div class="row"><img class="petimg" src="${P.thumb(br.id, ci, 'b' + br.id, kind)}"><span class="grow"><b>${br.name}</b><br><span class="dim small">${br.note}</span></span>${buy(s, 'petbuy', price, `data-id="${br.id}" data-c="${ci}" data-k="${kind}" ${full ? 'disabled' : ''}`)}</div>
          <div class="row wrap">${br.coats.map((co, i) => btn('petcoat', co[0], `data-id="${br.id}" data-c="${i}"`, i === ci ? 'tiny on' : 'tiny ghost')).join('')}</div></div>`;
      }
    } else if (view === 'secret' && secret) {
      const br = P.LEOPARD;
      h += `<p class="sub">You found a secret! A sanctuary will trust you with a snow leopard. They are big, shy cats that only eat raw meat (🥩 in Supplies). Two of them can have cubs.</p>${sexPick()}
        <div class="card petcard"><div class="row"><img class="petimg" src="${P.thumb(br.id, 0, 'secret', 'leopard')}"><span class="grow"><b>❄️ ${br.name}</b><br><span class="dim small">${br.note}</span></span>${buy(s, 'petbuy', br.price, `data-id="${br.id}" data-c="0" data-k="leopard" ${full ? 'disabled' : ''}`)}</div></div>`;
    }
    return h;
  };
  // actions from the tab (ui.js passes anything it does not know)
  P.onAct = function (s, ui, d) {
    const c = s.pets && s.pets.find((x) => x.id === d.id);
    switch (d.act) {
      case 'petview': ui.petView = d.id; return true;
      case 'petact': if (c) P.action(s, c, d.a); return true;
      case 'petcall': if (c) { const w = G.world.get(s); if (G.world.outside(G.world.view(s, (v) => ({ mode: v.mode, cottage: v.cottage })))) { G.toast(`${G.esc(c.name)} stays in the house. Call them when you're inside.`); return true; } G.world.raw(w, () => { if (!goTo(s, w, c, s.player.x + 20, s.player.y, { act: 'sit' })) { c.x = s.player.x + 18; c.y = s.player.y; c.act = 'sit'; c.t = 3; } }); G.audio.sfx(P.SPECIES[speciesOf(c)].sound); } return true;
      case 'petfood': if (P.buyFood(s, d.id)) G.toast('Stocked up! 🐾'); return true;
      case 'pettoy': if (P.buyToy(s, d.id)) G.toast('New toy! Right click a cat to play.', 'good'); return true;
      case 'petfurn': if (P.buyFurn(s, d.id)) G.toast('It\'s in your arms. Put it down with F or drag it with the mouse.', 'good'); return true;
      case 'fillbowls': {
        let n = 0;
        for (const b of s.decor) if (b.kind === 'catbowl') while ((b.food || 0) < 6) { const id = ['kibble', 'wet', 'dogfood'].find((k) => s.petStock.food[k] > 0); if (!id) break; s.petStock.food[id]--; b.food = (b.food || 0) + 1; n++; }
        G.toast(n ? `Filled the bowls with ${n} meal${n > 1 ? 's' : ''}.` : 'The bowls are already full.');
        return true;
      }
      case 'adopt': { const k = P.adopt(s, d.id); if (k) { G.toast(`${P.SPECIES[speciesOf(k)].icon} ${G.esc(k.name)} is home! Give them a pet and some food.`, 'good'); G.audio.sfx(P.SPECIES[speciesOf(k)].sound); ui.petView = 'mine'; } return true; }
      case 'petbuy': { const k = P.buy(s, d.id, +d.c, d.k || 'cat', ui.petSex || 'f'); if (k) { G.toast(`${P.SPECIES[speciesOf(k)].icon} Welcome home, ${G.esc(k.name)}!`, 'good'); G.audio.sfx(P.SPECIES[speciesOf(k)].sound); ui.petView = 'mine'; } return true; }
      case 'petsex': ui.petSex = d.id; return true;
      case 'petkind': ui.petKind = d.id; return true;
      case 'petbreed': {
        const o = s.pets.find((x) => x.id === d.o), r = P.breed(s, c, o);
        if (r === 'ok') { G.toast(`💞 ${G.esc(c.name)} and ${G.esc(o.name)} are expecting! The baby arrives in about ${Math.round(P.BREED_WAIT / 60)} minutes.`, 'good'); G.audio.sfx('purr'); }
        else G.toast(r === 'full' ? `You can only look after ${MAX} pets.` : 'They need to be happy grown-ups, a girl and a boy of the same kind.', 'bad');
        return true;
      }
      case 'petcode': {
        const v = (document.getElementById('petCode') || {}).value, r = P.redeem(s, v);
        if (r === 'leopard') { G.toast('❄️ Secret unlocked: a snow leopard is waiting for you in the Pets tab!', 'good'); G.audio.sfx('unlock'); ui.petView = 'secret'; }
        else if (r === 'again') { ui.petView = 'secret'; }
        else G.toast('That code does nothing.', 'bad');
        return true;
      }
      case 'petcoat': ui.petCoat = Object.assign(ui.petCoat || {}, { [d.id]: +d.c }); return true;
      case 'petname': { const k = s.pets.find((x) => x.id === d.id), v = (document.getElementById('petName') || {}).value; if (k && v && v.trim()) k.name = v.trim().slice(0, 16); document.getElementById('modal').classList.add('hidden'); return true; }
    }
    return false;
  };
  // using a bowl in the world tops it up
  P.useDecor = function (s, d) {
    if (d.kind !== 'catbowl') return false;
    const id = s.petStock && ['kibble', 'wet', 'dogfood'].find((k) => s.petStock.food[k] > 0);
    if (!id) { G.toast('No kibble, wet food or dog food to put in the bowl. Buy some in the 🐱 Pets tab.', 'bad'); return true; }
    let n = 0; while ((d.food || 0) < 6 && s.petStock.food[id] > 0) { s.petStock.food[id]--; d.food = (d.food || 0) + 1; n++; }
    G.render.say(s, n ? `Filled the bowl (${d.food}/6).` : 'The bowl is full.');
    return true;
  };
})(window.G);
