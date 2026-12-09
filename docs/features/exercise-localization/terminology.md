# Ukrainian exercise names

Migration `02_uk_exercise_names` reviews the 873-entry catalog and changes 849 `name.uk` values. The other 24 names
already match the selected terminology. English names, IDs, stable keys, instructions, muscle codes, equipment,
images, and workout references are preserved. Search fields refresh through the existing bilingual trigger.

## Naming decisions

Use established Ukrainian gym terminology for the movement, then specify equipment, position, grip, and variation.
Names use sentence case. Keep recognizable eponyms, such as Арнольда, Скотта, Зоттмана, Паллофа, and Тейта.
Retain equipment identifiers such as EZ, BOSU, GHD, and V-shaped handles. Do not translate every English word literally.

| English catalog term | Selected Ukrainian terminology |
| --- | --- |
| Crunches / Sit-Up | Скручування / Підйоми тулуба: keep these movements distinct. |
| Hammer Curls | Молоткові згинання рук; add equipment or position where needed. |
| Skullcrusher | Французький жим лежачи. |
| Glute Bridge / Hip Thrust | Сідничний міст на підлозі / сідничний міст з опорою на лаву (хіп-траст). |
| Calf Raise | Підйоми на носки; identify standing, seated, or machine variations. |
| Lat Pulldown | Тяга верхнього блока; retain grip and chest/behind-neck variants. |
| Clean / Power Clean / Jerk / Push Press | Взяття на груди / взяття на груди в напівприсід / поштовх / жимовий швунг. |
| Reverse Curl | Згинання прямим хватом or зворотні згинання; do not confuse this with an underhand grip. |
| Stretch / SMR | Розтягування / міофасціальний реліз; distinguish stretching from an exercise or an injury. |

The English title alone is sometimes misleading. For uncommon variants, the catalog's English instructions and
equipment were checked against the movement before choosing a descriptive Ukrainian name. Examples:

- `One Leg Barbell Squat` describes a rear-foot-elevated squat: Болгарські присідання зі штангою.
- `Skating` describes roller skating, so the name specifies роликові ковзани.
- `Physioball Hip Bridge` puts the upper back on the ball, so the name specifies опору спиною.
- `Windmills` describes crossing a straight leg while lying on the back; it is distinct from the kettlebell windmill.
- `Torso Rotation` uses a ball in the instructions, rather than a rotation machine.
- `Dumbbell Lying Pronation` describes shoulder rotation, rather than isolated forearm pronation.
- `Iron Cross` has no catalog instructions. The dumbbell squat-and-arm-sweep variation is identified from its equipment
  and the trainer's description below; the name distinguishes it from a gymnastics cross or a static strongman hold.

These are terminology and movement-identification decisions, not a claim that every uncommon variation has a single
official Ukrainian name. Descriptive names are used where an established short name could not be confirmed.
The existing instruction translations are not repaired by this migration.

## Research sources

The sources establish exercise-family terminology; the catalog variations are composed from those terms and the
original movement descriptions. This is not a copied exercise-title list or an automatic word-substitution translation.

- [Kherson State University: training-program material](https://ekhsuir.kspu.edu/bitstream/handle/123456789/14596/Necvetaeva_ffvs_2021.pdf),
  pp. 38–42: crunch, pullover, and leg-raise terminology.
- [National University of Physical Education and Sport: bodybuilding dissertation](https://uni-sport.edu.ua/sites/default/files/anons_zuhyst/diss_slavityak_o.s.pdf),
  pp. 82–83: hammer curls, Scott-bench curls, and French presses.
- [National University of Physical Education and Sport: rehabilitation exercise material](https://reposit.uni-sport.edu.ua/server/api/core/bitstreams/caa06cff-3714-43fd-83db-62c884aeb84f/content),
  p. 68: glute bridges and calf raises.
- [Sumy National Agrarian University: physical-education teaching manual](https://fht.snau.edu.ua/wp-content/uploads/2025/01/%D0%9D%D0%B0%D0%B2%D1%87%D0%B0%D0%BB%D1%8C%D0%BD%D0%BE-%D0%BC%D0%B5%D1%82%D0%BE%D0%B4%D0%B8%D1%87%D0%BD%D0%B8%D0%B9-%D0%BF%D0%BE%D1%81%D1%96%D0%B1%D0%BD%D0%B8%D0%BA-%D0%B4%D0%BE-%D0%BF%D1%80%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%BD%D0%B8%D1%85-%D0%B7%D0%B0%D0%BD%D1%8F%D1%82%D1%8C-%D0%B7-%D0%B4%D0%B8%D1%81%D1%86%D0%B8%D0%BF%D0%BB%D1%96%D0%BD%D0%B8-%D0%A4%D0%86%D0%97%D0%98%D0%A7%D0%9D%D0%95-%D0%92%D0%98%D0%A5%D0%9E%D0%92%D0%90%D0%9D%D0%9D%D0%AF-%D0%A7%D0%B0%D1%81%D1%82%D0%B8%D0%BD%D0%B0-2_compressed.pdf),
  sections on CrossFit and kettlebells: distinctions between cleans, snatches, jerks, and push presses.
- [Lviv State University of Physical Culture: modern sports science collection](https://www.ldufk.edu.ua/wp-content/uploads/2025/08/ost-msnu_2025_1.pdf),
  p. 113: Ukrainian CrossFit terminology, including goblet squats and box jumps.
- [Igor Sikorsky Kyiv Polytechnic Institute: jumping and speed training manual](https://ela.kpi.ua/server/api/core/bitstreams/c3cb7606-0bf8-48a1-85c1-09a6a29b6559/content),
  p. 36: Bulgarian squats and the rear-foot-elevated position.
- [Sport Science and Human Health](https://sporthealth.kubg.edu.ua/article/download/379663/361739),
  issue 2(16), 2026: Pallof press, dead bug, and Nordic-curl terminology.
- [T Nation: Exercises You've Never Tried 4](https://archive.t-nation.com/training/exercises-youve-never-tried-4/),
  Iron Cross section: the uncommon dumbbell movement, rather than a gymnastics cross.

## Applying and reverting the names

Apply `02_uk_exercise_names.up.sql` after migration 01. It matches exercises by stable `key`, checks the expected
English and previous Ukrainian names, and stops on missing exercises or conflicting edits. Reapplying is safe when
the names already match. The SQL contains both previous and new Ukrainian names for review.

`02_uk_exercise_names.down.sql` restores the previous Ukrainian names. Run it before rolling back migration 01.
It stops if a reviewed name has since been changed to a third value, rather than overwriting someone else's edit.
Both directions update only `name.uk`; unrelated JSON name properties remain intact.
