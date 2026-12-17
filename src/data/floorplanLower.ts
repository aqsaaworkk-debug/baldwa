// The ground and first floors of the walkthrough's building (client, 2026-12-17: two plans pasted in chat, "add two more
// floors of the same project ... display them exactly as the current floor plan"), traced like the second floor in
// floorplan.ts: every number is a pixel position in the ORIGINAL plan image, x to the right, y down (ground 1227 × 1281,
// first 1191 × 1320; the textures in public/images/plan/ are the crop below, enlarged 2×). Same scale estimate (60 px a
// metre). The plans have no names or sizes on the rooms; the names below are read from the furniture.
import { box, cyl, SECOND, type Floor } from './floorplan';

export const GROUND: Floor = {
  id: 'ground', name: 'Ground floor', short: 'GROUND',
  plan: {
    image: '/images/plan/ground-floor.webp',
    crop: { x: 105, y: 50, w: 1010, h: 1020 },
    centre: { x: 610, y: 560 },
    scale: 60,
    wall: 1.8,
    outline: [[117, 63], [1102, 63], [1102, 1062], [117, 1062]],   // the whole plot: house, yards and parking
    wells: [],
    stairs: { x0: 585, x1: 714, yTop: 853, tread: 20, steps: 10, rise: .17, up: true },
  },
  walls: [
    [117, 63, 530, 83], [636, 63, 1008, 83],                               // north (bath window between)
    [117, 83, 138, 363],                                                   // west
    [117, 341, 138, 363], [242, 341, 328, 363],                            // kitchen south (window between)
    [400, 83, 410, 166], [400, 266, 410, 345], [410, 210, 513, 220],       // pantry and breakfast nook
    [513, 63, 530, 94], [513, 148, 530, 345],                              // nook / bath
    [530, 178, 570, 188],                                                  // bath 1
    [670, 83, 683, 193], [670, 240, 683, 358],                             // bath 1 / bedroom
    [400, 343, 683, 358], [742, 340, 1008, 358],                           // south of the nook, bath and bedroom
    [988, 83, 1008, 161], [988, 271, 1008, 431], [988, 481, 1008, 583], [988, 630, 1008, 650], // east (windows, side door)
    [865, 408, 876, 650], [876, 481, 988, 496],                            // bath 2 and store
    [735, 632, 772, 652], [863, 632, 913, 650], [953, 632, 1008, 650],     // front (main door, store window)
    [164, 632, 371, 652], [164, 652, 185, 931], [164, 905, 203, 931], [422, 905, 452, 931], // family room
    [455, 762, 469, 832], [440, 889, 468, 932],                            // foyer
    [567, 762, 585, 932], [714, 634, 735, 932], [567, 906, 735, 932],      // staircase
  ],
  lift: [[455, 634, 583, 648], [455, 748, 583, 762], [455, 648, 469, 748], [567, 648, 583, 748]],
  glass: [
    [530, 68, 636, 78, 1.8], [138, 347, 242, 354, 1.8], [328, 347, 400, 354, 1.8], [517, 94, 525, 148, 1.8],
    [991, 161, 998, 271, 1.8], [991, 431, 998, 481, 1.8], [913, 637, 953, 644, 1.8], [203, 914, 422, 921, 1.8], // windows
    [166, 362, 174, 631, 1], [319, 362, 327, 631, 1],                                                            // courtyard
    [121, 363, 129, 1054, 1], [121, 1050, 819, 1058, 1], [1090, 63, 1098, 1046, 1], [1008, 63, 1098, 71, 1],   // plot boundary
    [723, 932, 731, 1050, 1],                                                                                    // parking
  ],
  doors: [
    [405, 211, 440, 180], [405, 220, 437, 253], [676, 195, 642, 224], [686, 354, 724, 313], [868, 362, 904, 393],
    [1003, 630, 963, 598], [772, 650, 805, 614], [863, 650, 830, 614], [465, 889, 441, 867],
  ],
  pieces: [
    // kitchen
    box(138, 83, 343, 129, .85), box(138, 129, 182, 341, .85), box(353, 85, 388, 128, 1.3), box(231, 191, 346, 251, .85),
    cyl(253, 262, 15, .5), cyl(288, 262, 15, .5), cyl(324, 262, 15, .5),
    // breakfast nook
    box(410, 268, 440, 343, .45), box(440, 320, 513, 343, .45), box(483, 220, 513, 320, .45),
    // bath 1 and wardrobe
    box(545, 83, 571, 123, .42), box(612, 150, 669, 188, .85),
    box(531, 188, 567, 303, 1.25), box(531, 303, 669, 343, 1.25), box(660, 246, 669, 300, 1), cyl(641, 262, 18, .4),
    // bedroom
    box(770, 84, 894, 213, .5), box(772, 85, 892, 118, .14, .5), box(740, 84, 768, 110, .5), box(904, 84, 932, 110, .5),
    box(782, 220, 881, 248, .42), box(762, 314, 900, 340, .5), box(788, 328, 875, 335, .55, .5), box(964, 83, 988, 338, .3),
    // courtyard
    box(175, 362, 318, 400, .25), box(175, 600, 318, 631, .25), box(213, 466, 240, 539, .3),
    // dining
    box(398, 431, 468, 582, .75),
    box(369, 446, 398, 478, .45), box(369, 490, 398, 521, .45), box(369, 533, 398, 566, .45),
    box(468, 446, 497, 478, .45), box(468, 490, 497, 521, .45), box(468, 533, 497, 566, .45),
    box(418, 408, 448, 431, .45), box(418, 582, 448, 607, .45),
    // living room
    box(588, 386, 656, 400, .7), box(588, 400, 656, 433, .42), { t: 'rbox', x: 567, y: 423, w: 62, d: 52, rot: .5, h: .45 },
    box(721, 458, 770, 596, .42), { t: 'rbox', x: 735, y: 440, w: 52, d: 70, rot: .75, h: .42 }, cyl(642, 509, 30, .35),
    // bath 2
    box(939, 359, 986, 389, .85), box(876, 412, 916, 482, .85), box(942, 439, 967, 478, .42),
    // family room
    box(188, 725, 240, 880, .42), box(237, 834, 376, 891, .42), box(268, 678, 345, 728, .42),
    { t: 'rbox', x: 362, y: 725, w: 60, d: 48, rot: -.75, h: .42 }, box(199, 698, 228, 724, .5), cyl(301, 786, 32, .35),
    // foyer, porch, planter
    box(468, 762, 566, 782, .75), box(468, 782, 489, 828, .75), box(486, 926, 552, 947, .2),
    box(768, 652, 865, 676, .15), box(885, 652, 1008, 695, .25),
    // car and gate
    box(930, 740, 1033, 1000, .5), box(942, 805, 1021, 975, .32, .5),
    box(836, 1050, 1083, 1058, .9), box(819, 1043, 836, 1062, 1.1), box(1083, 1043, 1102, 1062, 1.1),
  ],
  plants: [
    [305, 217, .85], [197, 380, .25], [234, 380, .25], [263, 380, .25], [290, 380, .25],
    [197, 614, .25], [234, 614, .25], [263, 614, .25], [290, 614, .25], [227, 503, .3],
    [433, 505, .75], [561, 425, .45], [960, 316, 0], [206, 857, 0], [301, 786, .35],
    [904, 675, .25], [945, 675, .25], [983, 675, .25],
  ],
  lamps: [[754, 97], [918, 97], [213, 711]],
  lights: [
    [270, 220, 1.6, 1], [835, 200, 1.5, 1], [640, 500, 1.9, 1.5], [433, 505, 1.9, 1.2], [300, 790, 1.5, 1], // kitchen, bedroom, living, dining, family
    [600, 140, 1.6, .7], [930, 440, 1.6, .7], [460, 290, 1.6, .7], [246, 500, 1.7, .8],                    // baths, nook, courtyard
    [980, 870, 1.7, .8], [517, 850, 1.6, .7],                                                              // parking, foyer
  ],
  lowLights: [0, 1, 2, 3, 4, 9],
  rooms: [
    { id: 'kitchen', name: 'Kitchen', note: 'Island with stools', r: [138, 83, 400, 341] },
    { id: 'pantry', name: 'Pantry', note: 'Off the kitchen', r: [410, 83, 513, 210] },
    { id: 'nook', name: 'Breakfast nook', note: 'Bench seating', r: [410, 220, 513, 343] },
    { id: 'bath1', name: 'Bath 1', note: 'Attached', r: [530, 83, 670, 178] },
    { id: 'ward', name: 'Wardrobe', note: 'Walk-in', r: [530, 188, 670, 343] },
    { id: 'bed', name: 'Bedroom', note: 'With bath and wardrobe', r: [683, 83, 988, 340] },
    { id: 'court', name: 'Courtyard', note: 'Water feature', r: [175, 362, 318, 631] },
    { id: 'dining', name: 'Dining', note: 'Eight seats', r: [340, 380, 520, 625] },
    { id: 'living', name: 'Living room', note: 'Sofas round a rug', r: [530, 370, 860, 625] },
    { id: 'bath2', name: 'Bath 2', note: 'Common', r: [876, 358, 988, 481] },
    { id: 'store', name: 'Store', note: 'Storage', r: [876, 496, 988, 632] },
    { id: 'family', name: 'Family room', note: 'TV and sectional', r: [185, 652, 455, 905] },
    { id: 'lift', name: 'Lift', note: 'Passenger lift', r: [469, 648, 567, 748] },
    { id: 'foyer', name: 'Foyer', note: 'By the lift', r: [469, 762, 567, 925] },
    { id: 'stair', name: 'Staircase', note: 'To the first floor', r: [585, 648, 714, 906] },
    { id: 'entry', name: 'Entrance', note: 'Main door', r: [735, 652, 885, 700] },
    { id: 'parking', name: 'Parking', note: 'Car porch and gate', r: [735, 700, 1088, 1048] },
  ],
  facts: { floor: 'Ground floor', bedrooms: 1, baths: 2, extra: 'Kitchen + parking' },
  alt: 'the ground floor: kitchen, dining, living room, a bedroom with bath, family room, courtyard, lift, staircase and parking',
};

export const FIRST: Floor = {
  id: 'first', name: 'First floor', short: 'FIRST',
  plan: {
    image: '/images/plan/first-floor.webp',
    crop: { x: 100, y: 75, w: 990, h: 870 },
    centre: { x: 592, y: 507 },
    scale: 60,
    wall: 1.8,
    outline: [[112, 85], [1072, 85], [1072, 857], [725, 857], [725, 930], [558, 930], [558, 912], [465, 912], [465, 927],
      [151, 927], [151, 636], [160, 636], [160, 372], [112, 372]],
    wells: [{ x0: 581, y0: 650, x1: 702, y1: 910, depth: 2.1 }],   // staircase
    stairs: { x0: 581, x1: 702, yTop: 910, tread: 23, steps: 11, rise: .17 },
  },
  walls: [
    [112, 85, 1072, 102],                                                  // north
    [112, 102, 130, 372],                                                  // west
    [112, 348, 198, 372], [315, 348, 392, 372],                            // bedroom 1, south (window between)
    [452, 102, 463, 256], [452, 311, 463, 372],                            // bedroom 1 / bath 1
    [463, 252, 495, 263], [544, 252, 608, 263],                            // bath 1 / wardrobe 1
    [608, 102, 620, 372], [620, 198, 655, 208],                            // bath 1 / bath 2, bath 2
    [750, 102, 759, 210], [750, 258, 759, 372],                            // bath 2 / bedroom 2
    [452, 364, 762, 377], [827, 353, 1072, 370],                           // south of the baths, bedroom 2
    [1054, 102, 1072, 175], [1054, 282, 1072, 656],                        // east (window between)
    [929, 422, 943, 590], [943, 533, 1054, 543], [929, 638, 1072, 656],    // bath 3 and store
    [725, 635, 760, 657],                                                  // terrace
    [150, 636, 392, 654],                                                  // bedroom 3 north
    [151, 654, 170, 703], [151, 856, 170, 927], [151, 906, 465, 927], [440, 898, 465, 927], // bedroom 3
    [558, 770, 581, 930], [702, 635, 725, 930], [558, 910, 725, 930],      // staircase
  ],
  lift: [[451, 635, 576, 650], [451, 755, 576, 770], [451, 650, 465, 755], [562, 650, 576, 755]],
  glass: [
    [198, 356, 315, 362, 1.8], [1060, 175, 1066, 282, 1.8], [157, 703, 164, 856, 1.8], [454, 770, 461, 898, 1.8], [760, 640, 929, 651, 1.8], // windows
    [495, 256, 544, 259, 1.6], [515, 165, 607, 168, 1.6], [944, 471, 1001, 475, 1.6],                                                       // shower screens
    [160, 371, 166, 636, 1], [325, 371, 331, 636, 1], [465, 906, 558, 912, 1], [1066, 656, 1072, 856, 1], [725, 850, 1072, 856, 1],         // railings
    [638, 655, 642, 850, .9],                                                                                                                // stair rail
  ],
  doors: [
    [457, 262, 494, 299], [447, 368, 413, 324], [754, 212, 722, 246], [768, 368, 805, 324],
    [933, 374, 970, 405], [935, 636, 972, 606], [449, 643, 414, 682],
  ],
  pieces: [
    // bedroom 1
    box(132, 149, 270, 265, .5), box(132, 150, 167, 264, .14, .5), box(132, 116, 164, 148, .5), box(132, 265, 164, 298, .5),
    box(271, 162, 301, 257, .42), box(417, 117, 452, 249, .5), box(441, 128, 447, 200, .55, .5),
    // bath 1 and wardrobe 1
    box(463, 158, 516, 168, .85), box(475, 169, 500, 214, .42), box(574, 213, 606, 252, .85),
    box(586, 263, 607, 327, 1), box(463, 327, 607, 364, 1.25),
    // bath 2 and wardrobe 2
    box(632, 103, 660, 149, .42), box(702, 166, 750, 208, .85),
    box(621, 208, 654, 325, 1.25), box(620, 325, 740, 364, 1.25), box(738, 267, 750, 325, 1), cyl(720, 289, 18, .4),
    // bedroom 2
    box(848, 103, 973, 246, .5), box(852, 104, 970, 140, .14, .5), box(810, 103, 848, 139, .5), box(973, 103, 1011, 139, .5),
    box(858, 253, 962, 283, .42), box(837, 323, 990, 353, .5), box(868, 341, 961, 348, .55, .5), box(1037, 103, 1054, 353, .45),
    // courtyard and the chairs beside it
    box(168, 371, 323, 410, .25), box(168, 602, 323, 635, .25), box(209, 474, 238, 553, .3),
    box(353, 448, 398, 491, .45), cyl(373, 519, 17, .45), box(353, 545, 398, 589, .45),
    // lounge
    box(501, 389, 688, 401, .75), box(501, 401, 688, 454, .42), box(501, 454, 540, 498, .42), box(677, 401, 688, 454, .6),
    box(576, 452, 672, 493, .35), box(702, 406, 726, 430, .45), box(706, 447, 743, 490, .45), box(706, 493, 743, 537, .45),
    // bath 3
    box(1005, 371, 1048, 403, .85), box(1008, 425, 1035, 463, .42),
    // bedroom 3
    box(229, 656, 349, 785, .5), box(232, 657, 346, 688, .14, .5), box(200, 655, 229, 683, .5), box(349, 655, 378, 683, .5),
    box(239, 793, 340, 821, .42), box(202, 869, 436, 906, .5), box(234, 889, 325, 899, .55, .5), cyl(395, 853, 18, .4),
    box(170, 654, 187, 906, .45),
    // terrace
    box(750, 680, 790, 798, .25), cyl(781, 707, 22, .4), cyl(777, 758, 14, .4), { t: 'rbox', x: 822, y: 700, w: 50, d: 34, rot: -.35, h: .35 },
  ],
  plants: [
    [440, 232, .5], [192, 391, .25], [228, 391, .25], [262, 391, .25], [296, 391, .25],
    [192, 617, .25], [228, 620, .25], [262, 617, .25], [296, 617, .25], [223, 512, .3],
    [373, 519, .45], [516, 404, .75], [714, 418, .45], [628, 470, .35], [395, 889, .5],
    [781, 707, .4], [777, 758, .4], [1034, 822, 0],
  ],
  lamps: [[148, 132], [148, 281], [829, 121], [993, 121], [215, 669], [363, 669]],
  lights: [
    [290, 230, 1.5, 1], [905, 230, 1.5, 1], [300, 780, 1.5, 1],             // bedrooms
    [610, 480, 1.9, 1.5], [830, 520, 1.9, 1.3],                             // lounge
    [535, 200, 1.6, .7], [685, 150, 1.6, .7], [1000, 450, 1.6, .7],         // baths
    [614, 300, 1.6, .7],                                                    // wardrobes
    [880, 750, 1.7, 1],                                                     // terrace
    [246, 500, 1.7, .8],                                                    // courtyard
  ],
  lowLights: [0, 1, 2, 3, 4, 9],
  rooms: [
    { id: 'bed1', name: 'Bedroom 1', note: 'With bath and wardrobe', r: [130, 102, 452, 348] },
    { id: 'bath1', name: 'Bath 1', note: 'Attached', r: [463, 102, 608, 252] },
    { id: 'ward1', name: 'Wardrobe 1', note: 'Walk-in', r: [463, 263, 608, 364] },
    { id: 'bath2', name: 'Bath 2', note: 'Attached', r: [620, 102, 750, 198] },
    { id: 'ward2', name: 'Wardrobe 2', note: 'Walk-in', r: [620, 208, 750, 364] },
    { id: 'bed2', name: 'Bedroom 2', note: 'With bath and wardrobe', r: [759, 102, 1054, 353] },
    { id: 'court', name: 'Courtyard', note: 'Water feature', r: [166, 372, 325, 636] },
    { id: 'lounge', name: 'Family lounge', note: 'Sofa and armchairs', r: [331, 377, 929, 636] },
    { id: 'bath3', name: 'Bath 3', note: 'Common', r: [943, 377, 1054, 533] },
    { id: 'store', name: 'Store', note: 'Storage', r: [943, 543, 1054, 638] },
    { id: 'bed3', name: 'Bedroom 3', note: 'With TV unit', r: [170, 654, 451, 906] },
    { id: 'lift', name: 'Lift', note: 'Passenger lift', r: [465, 650, 562, 755] },
    { id: 'balcony', name: 'Balcony', note: 'Glass railing', r: [465, 770, 558, 906] },
    { id: 'stair', name: 'Staircase', note: 'Up and down', r: [581, 652, 702, 910] },
    { id: 'terrace', name: 'Terrace', note: 'Seating and planter', r: [725, 657, 1066, 850] },
  ],
  facts: { floor: 'First floor', bedrooms: 3, baths: 3, extra: 'Lounge + terrace' },
  alt: 'the first floor: three bedrooms with baths, a family lounge by the courtyard, a terrace, lift and staircase',
};

// The drop-down's floors, bottom up; the section opens on the second floor, as before.
export const FLOORS: Floor[] = [GROUND, FIRST, SECOND];
export const DEFAULT_FLOOR: Floor['id'] = 'second';
