-- Restore the previous Ukrainian instructions for the same 30 coach exercises.
-- Only coach 92233722 and instructions.uk are changed; English and dictionary content are preserved.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.coach_exercise IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE coach_exercise_uk_instruction_changes ON COMMIT DROP AS
SELECT * FROM jsonb_to_recordset($translations$
[
  {
    "id": 1,
    "system_exercise_id": 44,
    "english_hash": "9ef8d2d2fdb0c9ffe9d2909cd07e05db",
    "previous_uk_hash": "a264126d22278fcac6c61bcbeb3d5bfa",
    "previous_uk": "Виконуй рух контрольовано: lie back on a flat bench. using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. this will be your starting position.\nВиконуй рух контрольовано: from the starting position, breathe in and begin coming down slowly until the bar touches your middle chest.\nВиконуй рух контрольовано: after a brief pause, push the bar back to the starting position as you breathe out. focus on pushing the bar using your chest muscles. lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. tip: ideally, lowering the weight should take about twice as long as raising it.\nВиконуй рух контрольовано: repeat the movement for the prescribed amount of repetitions.\nВиконуй рух контрольовано: when you are done, place the bar back in the rack.",
    "localized_uk": "Ляжте на горизонтальну лаву. Візьміться за гриф середнім хватом: у середині руху кут між плечем і передпліччям має становити приблизно 90°. Зніміть штангу зі стійок і тримайте її над грудьми на випрямлених руках.\nНа вдиху повільно опустіть штангу до середини грудей.\nПісля короткої паузи на видиху вичавіть штангу вгору, зосереджуючись на роботі грудних м’язів. Випряміть руки, напружте грудні м’язи й затримайтеся на секунду. Опускайте штангу приблизно вдвічі повільніше, ніж підіймаєте.\nВиконайте кількість повторень, передбачену програмою.\nЗавершивши підхід, поверніть штангу на стійки."
  },
  {
    "id": 2,
    "system_exercise_id": 64,
    "english_hash": "7cf3e7c8e2b5097965ee9afe7df47fef",
    "previous_uk_hash": "bca124f6abf2f6c3c56139edd9cd4441",
    "previous_uk": "Виконуй рух контрольовано: this exercise is best performed inside a squat rack for safety purposes. to begin, first set the bar on a rack to just below shoulder level. once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it.\nВиконуй рух контрольовано: hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso.\nВиконуй рух контрольовано: step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. keep your head up at all times and also maintain a straight back. this will be your starting position. (note: for the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances discussed in the foot stances section).\nВиконуй рух контрольовано: begin to slowly lower the bar by bending the knees and hips as you maintain a straight posture with the head up. continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees. inhale as you perform this portion of the movement. tip: if you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. if your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly.\nВиконуй рух контрольовано: begin to raise the bar as you exhale by pushing the floor with the heel of your foot as you straighten the legs again and go back to the starting position.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Виконуйте вправу в силовій рамі. Установіть гриф трохи нижче рівня плечей, навантажте штангу й підсядьте під неї. Розташуйте гриф на верхній частині спини, трохи нижче шиї.\nУтримуючи гриф обома руками, випряміть ноги й тулуб та зніміть штангу зі стійок.\nВідійдіть від стійок. Поставте стопи приблизно на ширині плечей, носки трохи розверніть назовні. Тримайте голову піднятою, а спину рівною. У цьому варіанті використовується середня постановка ніг.\nНа вдиху повільно опускайтеся, згинаючи коліна й кульшові суглоби. Зберігайте рівну спину та підняту голову. Опустіться до кута в колінах трохи меншого за 90°. Стежте, щоб коліна не виходили за лінію носків.\nНа видиху, відштовхуючись п’ятами від підлоги, випряміть ноги й поверніться у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 3,
    "system_exercise_id": 47,
    "english_hash": "58189f06cb428435249a28b1e929586c",
    "previous_uk_hash": "83b94431d4ed96644ebb78251d120051",
    "previous_uk": "Виконуй рух контрольовано: stand in front of a loaded barbell.\nВиконуй рух контрольовано: while keeping the back as straight as possible, bend your knees, bend forward and grasp the bar using a medium (shoulder width) overhand grip. this will be the starting position of the exercise. tip: if it is difficult to hold on to the bar with this grip, alternate your grip or use wrist straps.\nВиконуй рух контрольовано: while holding the bar, start the lift by pushing with your legs while simultaneously getting your torso to the upright position as you breathe out. in the upright position, stick your chest out and contract the back by bringing the shoulder blades back. think of how the soldiers in the military look when they are in standing in attention.\nВиконуй рух контрольовано: go back to the starting position by bending at the knees while simultaneously leaning the torso forward at the waist while keeping the back straight. when the weights on the bar touch the floor you are back at the starting position and ready to perform another repetition.\nВиконуй рух контрольовано: perform the amount of repetitions prescribed in the program.",
    "localized_uk": "Станьте перед штангою, що лежить на підлозі.\nЗберігаючи рівну спину, зігніть коліна, нахиліться й візьміться за гриф прямим хватом приблизно на ширині плечей. Якщо утримувати штангу складно, можна використати різнохват або кистьові лямки.\nНа видиху почніть підйом, відштовхуючись ногами від підлоги й одночасно випрямляючи тулуб. У верхній точці випряміться, розправте груди та відведіть лопатки назад.\nЩоб опустити штангу, зігніть коліна й нахиліть тулуб уперед у кульшових суглобах, зберігаючи рівну спину. Коли диски торкнуться підлоги, ви повернетеся у вихідне положення.\nВиконайте кількість повторень, передбачену програмою."
  },
  {
    "id": 4,
    "system_exercise_id": 858,
    "english_hash": "79d903be870ec97f4e93c87cfad62ed2",
    "previous_uk_hash": "011ea99a91a04749e27be1978bc8dfe0",
    "previous_uk": "Виконуй рух контрольовано: sit down on a pull-down machine with a wide bar attached to the top pulley. make sure that you adjust the knee pad of the machine to fit your height. these pads will prevent your body from being raised by the resistance attached to the bar.\nВиконуй рух контрольовано: grab the bar with the palms facing forward using the prescribed grip. note on grips: for a wide grip, your hands need to be spaced out at a distance wider than shoulder width. for a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width.\nВиконуй рух контрольовано: as you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. this is your starting position.\nВиконуй рух контрольовано: as you breathe out, bring the bar down until it touches your upper chest by drawing the shoulders and the upper arms down and back. tip: concentrate on squeezing the back muscles once you reach the full contracted position. the upper torso should remain stationary and only the arms should move. the forearms should do no other work except for holding the bar; therefore do not try to pull down the bar using the forearms.\nВиконуй рух контрольовано: after a second at the contracted position squeezing your shoulder blades together, slowly raise the bar back to the starting position when your arms are fully extended and the lats are fully stretched. inhale during this portion of the movement.\nВиконуй рух контрольовано: repeat this motion for the prescribed amount of repetitions.",
    "localized_uk": "Сядьте у тренажер із широкою рукояткою на верхньому блоці. Відрегулюйте валики над стегнами, щоб під час тяги вага не підіймала вас із сидіння.\nВізьміться за рукоятку прямим хватом, долонями вперед. Для широкого хвата розташуйте кисті ширше плечей; для середнього — на ширині плечей; для вузького — ближче одна до одної.\nВипряміть руки над головою, відхиліть тулуб назад приблизно на 30°, зберігаючи природний прогин у попереку, та розправте груди.\nНа видиху потягніть рукоятку до верхньої частини грудей, спрямовуючи плечі й лікті вниз і назад. Зосередьтеся на скороченні м’язів спини. Не розгойдуйте тулуб; кистями лише утримуйте рукоятку.\nЗатримайтеся на секунду, звівши лопатки. На вдиху повільно поверніть рукоятку вгору, випрямляючи руки й розтягуючи найширші м’язи спини.\nВиконайте кількість повторень, передбачену програмою."
  },
  {
    "id": 5,
    "system_exercise_id": 772,
    "english_hash": "defd3bc6bb7c43fde9a20584c2d7eef6",
    "previous_uk_hash": "fa5e689f645ab7ae39b116e7f8bd4cb7",
    "previous_uk": "Виконуй рух контрольовано: start by placing a barbell that is about chest high on a squat rack. once you have selected the weights, grab the barbell using a pronated (palms facing forward) grip. make sure to grip the bar wider than shoulder width apart from each other.\nВиконуй рух контрольовано: slightly bend the knees and place the barbell on your collar bone. lift the barbell up keeping it lying on your chest. take a step back and position your feet shoulder width apart from each other.\nВиконуй рух контрольовано: once you pick up the barbell with the correct grip length, lift the bar up over your head by locking your arms. hold at about shoulder level and slightly in front of your head. this is your starting position.\nВиконуй рух контрольовано: lower the bar down to the collarbone slowly as you inhale.\nВиконуй рух контрольовано: lift the bar back up to the starting position as you exhale.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Установіть штангу на стійках приблизно на рівні грудей. Візьміться за гриф прямим хватом, долонями вперед, трохи ширше плечей.\nЗлегка зігніть коліна, підведіть груди під гриф і розташуйте його біля ключиць. Зніміть штангу зі стійок, зробіть крок назад і поставте стопи на ширині плечей.\nУтримуючи штангу перед головою на рівні плечей, вичавіть її над головою до випрямлення рук.\nНа вдиху повільно опустіть гриф до ключиць.\nНа видиху знову вичавіть штангу над головою.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 6,
    "system_exercise_id": 80,
    "english_hash": "7dfeb8d34b319a0d17a283e7fde4f433",
    "previous_uk_hash": "76cb190f385f847a943c61bc80a66b6f",
    "previous_uk": "Виконуй рух контрольовано: holding a barbell with a pronated grip (palms facing down), bend your knees slightly and bring your torso forward, by bending at the waist, while keeping the back straight until it is almost parallel to the floor. tip: make sure that you keep the head up. the barbell should hang directly in front of you as your arms hang perpendicular to the floor and your torso. this is your starting position.\nВиконуй рух контрольовано: now, while keeping the torso stationary, breathe out and lift the barbell to you. keep the elbows close to the body and only use the forearms to hold the weight. at the top contracted position, squeeze the back muscles and hold for a brief pause.\nВиконуй рух контрольовано: then inhale and slowly lower the barbell back to the starting position.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Візьміться за штангу прямим хватом, долонями вниз. Злегка зігніть коліна й нахиліть тулуб уперед у кульшових суглобах майже до паралелі з підлогою. Зберігайте рівну спину та підняту голову. Руки зі штангою вільно опущені перед вами.\nНе змінюючи положення тулуба, на видиху підтягніть штангу до себе. Тримайте лікті близько до тіла, а кистями лише утримуйте гриф. У верхній точці напружте м’язи спини й зробіть коротку паузу.\nНа вдиху повільно опустіть штангу у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 7,
    "system_exercise_id": 665,
    "english_hash": "094963141b38b2782c0e5021e232d056",
    "previous_uk_hash": "7057427e500527cae7697396c01d9b8a",
    "previous_uk": "Виконуй рух контрольовано: pick a couple of dumbbells and stand with a straight torso and the dumbbells by your side at arms length with the palms of the hand facing you. this will be your starting position.\nВиконуй рух контрольовано: while maintaining the torso in a stationary position (no swinging), lift the dumbbells to your side with a slight bend on the elbow and the hands slightly tilted forward as if pouring water in a glass. continue to go up until you arms are parallel to the floor. exhale as you execute this movement and pause for a second at the top.\nВиконуй рух контрольовано: lower the dumbbells back down slowly to the starting position as you inhale.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Візьміть гантелі й станьте рівно. Опустіть руки вздовж тіла, долонями до стегон.\nБез розгойдування тулуба підніміть гантелі через сторони до рівня плечей. Лікті залишайте трохи зігнутими, а кисті злегка нахиліть уперед, наче виливаєте воду зі склянки. Піднімайте руки на видиху й затримайтеся на секунду у верхній точці.\nНа вдиху повільно опустіть гантелі у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 8,
    "system_exercise_id": 410,
    "english_hash": "05b09934349025bc5474c4f2061608dc",
    "previous_uk_hash": "bb5b5b467e98a162e4362fe6f4af1e86",
    "previous_uk": "Виконуй рух контрольовано: for this exercise you will need to use a leg extension machine. first choose your weight and sit on the machine with your legs under the pad (feet pointed forward) and the hands holding the side bars. this will be your starting position. tip: you will need to adjust the pad so that it falls on top of your lower leg (just above your feet). also, make sure that your legs form a 90-degree angle between the lower and upper leg. if the angle is less than 90-degrees then that means the knee is over the toes which in turn creates undue stress at the knee joint. if the machine is designed that way, either look for another machine or just make sure that when you start executing the exercise you stop going down once you hit the 90-degree angle.\nВиконуй рух контрольовано: using your quadriceps, extend your legs to the maximum as you exhale. ensure that the rest of the body remains stationary on the seat. pause a second on the contracted position.\nВиконуй рух контрольовано: slowly lower the weight back to the original position as you inhale, ensuring that you do not go past the 90-degree angle limit.\nВиконуй рух контрольовано: repeat for the recommended amount of times.",
    "localized_uk": "Виберіть вагу й сядьте у тренажер для розгинання ніг. Заведіть гомілки під валик, спрямуйте стопи вперед і візьміться за бічні рукоятки. Відрегулюйте валик так, щоб він лежав на передній поверхні гомілок трохи вище стоп. У вихідному положенні кут у колінах має становити приблизно 90°; під час повернення не згинайте ноги сильніше.\nНа видиху, напружуючи передню поверхню стегон, повністю розігніть ноги. Тулуб має залишатися нерухомим на сидінні. Затримайтеся на секунду.\nНа вдиху повільно опустіть вагу, повертаючись до кута приблизно 90° у колінах.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 9,
    "system_exercise_id": 412,
    "english_hash": "528da72d929176eb389e77edb77b4970",
    "previous_uk_hash": "a480328fd20c61886e67128554fbcd13",
    "previous_uk": "Виконуй рух контрольовано: using a leg press machine, sit down on the machine and place your legs on the platform directly in front of you at a medium (shoulder width) foot stance. (note: for the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances described in the foot positioning section).\nВиконуй рух контрольовано: lower the safety bars holding the weighted platform in place and press the platform all the way up until your legs are fully extended in front of you. tip: make sure that you do not lock your knees. your torso and the legs should make a perfect 90-degree angle. this will be your starting position.\nВиконуй рух контрольовано: as you inhale, slowly lower the platform until your upper and lower legs make a 90-degree angle.\nВиконуй рух контрольовано: pushing mainly with the heels of your feet and using the quadriceps go back to the starting position as you exhale.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions and ensure to lock the safety pins properly once you are done. you do not want that platform falling on you fully loaded.",
    "localized_uk": "Сядьте у тренажер для жиму ногами й поставте стопи на платформу приблизно на ширині плечей. У цьому варіанті використовується середня постановка ніг.\nВідтисніть платформу й зніміть її із запобіжних упорів. Розігніть ноги, не блокуючи коліна. У вихідному положенні кут між тулубом і ногами має становити приблизно 90°.\nНа вдиху повільно опустіть платформу до кута приблизно 90° між стегнами й гомілками.\nНа видиху вичавіть платформу назад, переважно спираючись на п’яти та напружуючи передню поверхню стегон.\nВиконайте рекомендовану кількість повторень. Після завершення надійно зафіксуйте платформу запобіжними упорами."
  },
  {
    "id": 10,
    "system_exercise_id": 45,
    "english_hash": "a2c92285b61be396c799ff4f1d13847b",
    "previous_uk_hash": "d3ecf3d6acfb4f316db86dc5d39373e5",
    "previous_uk": "Виконуй рух контрольовано: stand up with your torso upright while holding a barbell at a shoulder-width grip. the palm of your hands should be facing forward and the elbows should be close to the torso. this will be your starting position.\nВиконуй рух контрольовано: while holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. tip: only the forearms should move.\nВиконуй рух контрольовано: continue the movement until your biceps are fully contracted and the bar is at shoulder level. hold the contracted position for a second and squeeze the biceps hard.\nВиконуй рух контрольовано: slowly begin to bring the bar back to starting position as your breathe in.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Станьте рівно й візьміться за штангу хватом на ширині плечей, долонями вперед. Лікті тримайте близько до тулуба.\nНа видиху зігніть руки, напружуючи біцепси. Плечі залишайте нерухомими: рухаються лише передпліччя.\nПідніміть штангу до рівня плечей, максимально скоротіть біцепси й затримайтеся на секунду.\nНа вдиху повільно опустіть штангу у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 11,
    "system_exercise_id": 825,
    "english_hash": "8d0836817073366310fcfdf9ef1aeca0",
    "previous_uk_hash": "b5b82675ac8381af68a06855d30d3a0d",
    "previous_uk": "Виконуй рух контрольовано: attach a straight or angled bar to a high pulley and grab with an overhand grip (palms facing down) at shoulder width.\nВиконуй рух контрольовано: standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. the forearms should be pointing up towards the pulley as they hold the bar. this is your starting position.\nВиконуй рух контрольовано: using the triceps, bring the bar down until it touches the front of your thighs and the arms are fully extended perpendicular to the floor. the upper arms should always remain stationary next to your torso and only the forearms should move. exhale as you perform this movement.\nВиконуй рух контрольовано: after a second hold at the contracted position, bring the bar slowly up to the starting point. breathe in as you perform this step.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Приєднайте пряму або вигнуту рукоятку до верхнього блока. Візьміться за неї прямим хватом на ширині плечей, долонями вниз.\nСтаньте рівно й трохи нахиліться вперед. Тримайте лікті біля тулуба, а передпліччя спрямуйте вгору до блока.\nНа видиху, напружуючи трицепси, опустіть рукоятку до передньої поверхні стегон і повністю розігніть руки. Плечі та лікті залишайте нерухомими біля тулуба: рухаються лише передпліччя.\nЗатримайтеся на секунду. На вдиху повільно поверніть рукоятку у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 12,
    "system_exercise_id": 344,
    "english_hash": "99c347d6ae59699b02022a135af5f916",
    "previous_uk_hash": "b295e846046079318285f3ec9c3bc5d2",
    "previous_uk": "Виконуй рух контрольовано: lie back on an incline bench with a dumbbell in each hand atop your thighs. the palms of your hands will be facing each other.\nВиконуй рух контрольовано: then, using your thighs to help push the dumbbells up, lift the dumbbells one at a time so that you can hold them at shoulder width.\nВиконуй рух контрольовано: once you have the dumbbells raised to shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. this will be your starting position.\nВиконуй рух контрольовано: be sure to keep full control of the dumbbells at all times. then breathe out and push the dumbbells up with your chest.\nВиконуй рух контрольовано: lock your arms at the top, hold for a second, and then start slowly lowering the weight. tip ideally, lowering the weights should take about twice as long as raising them.\nВиконуй рух контрольовано: repeat the movement for the prescribed amount of repetitions.\nВиконуй рух контрольовано: when you are done, place the dumbbells back on your thighs and then on the floor. this is the safest manner to release the dumbbells.",
    "localized_uk": "Сядьте на похилу лаву, тримаючи гантелі на стегнах долонями одна до одної, а потім відхиліться спиною на лаву.\nДопомагаючи собі стегнами, по черзі підніміть гантелі до рівня плечей і розташуйте їх приблизно на ширині плечей.\nРозверніть кисті долонями вперед. Це вихідне положення для жиму.\nУвесь час утримуйте гантелі під контролем. На видиху вичавіть їх угору, напружуючи грудні м’язи.\nУ верхній точці випряміть руки й затримайтеся на секунду, після чого повільно опустіть гантелі. Опускання має тривати приблизно вдвічі довше, ніж підйом.\nВиконайте кількість повторень, передбачену програмою.\nПісля завершення поверніть гантелі на стегна, а потім поставте на підлогу."
  },
  {
    "id": 13,
    "system_exercise_id": 224,
    "english_hash": "88276c3a01f0002a9b338eaa81fb6c83",
    "previous_uk_hash": "87e94926ccf83fa3dd7d7facf6d572a5",
    "previous_uk": "Виконуй рух контрольовано: stand up straight with a dumbbell in each hand at arm's length. keep your elbows close to your torso and rotate the palms of your hands until they are facing forward. this will be your starting position.\nВиконуй рух контрольовано: now, keeping the upper arms stationary, exhale and curl the weights while contracting your biceps. continue to raise the weights until your biceps are fully contracted and the dumbbells are at shoulder level. hold the contracted position for a brief pause as you squeeze your biceps.\nВиконуй рух контрольовано: then, inhale and slowly begin to lower the dumbbells back to the starting position.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Станьте рівно з гантелями в опущених руках. Тримайте лікті близько до тулуба й розверніть долоні вперед.\nНе рухаючи плечима, на видиху зігніть руки та підніміть гантелі до рівня плечей. Напружте біцепси й зробіть коротку паузу у верхній точці.\nНа вдиху повільно опустіть гантелі у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 14,
    "system_exercise_id": 560,
    "english_hash": "751495e434cb42dad6d0f773f4c067d7",
    "previous_uk_hash": "d1e65501a0d8fe4926c4f15848039a9a",
    "previous_uk": "Виконуй рух контрольовано: grab the pull-up bar with the palms facing forward using the prescribed grip. note on grips: for a wide grip, your hands need to be spaced out at a distance wider than your shoulder width. for a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width.\nВиконуй рух контрольовано: as you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. this is your starting position.\nВиконуй рух контрольовано: pull your torso up until the bar touches your upper chest by drawing the shoulders and the upper arms down and back. exhale as you perform this portion of the movement. tip: concentrate on squeezing the back muscles once you reach the full contracted position. the upper torso should remain stationary as it moves through space and only the arms should move. the forearms should do no other work other than hold the bar.\nВиконуй рух контрольовано: after a second on the contracted position, start to inhale and slowly lower your torso back to the starting position when your arms are fully extended and the lats are fully stretched.\nВиконуй рух контрольовано: repeat this motion for the prescribed amount of repetitions.",
    "localized_uk": "Візьміться за перекладину прямим хватом, долонями вперед. Для широкого хвата розташуйте кисті ширше плечей; для середнього — на ширині плечей; для вузького — ближче одна до одної.\nПовисніть на випрямлених руках. Відхиліть тулуб назад приблизно на 30°, зберігаючи природний прогин у попереку, та розправте груди.\nНа видиху підтягніть тулуб до перекладини так, щоб вона торкнулася верхньої частини грудей. Спрямовуйте плечі й лікті вниз і назад та зосередьтеся на скороченні м’язів спини. Не розгойдуйтеся й не змінюйте нахил тулуба; кистями лише утримуйте перекладину.\nЗатримайтеся на секунду у верхній точці. На вдиху повільно опустіться до випрямлення рук і розтягнення найширших м’язів спини.\nВиконайте кількість повторень, передбачену програмою."
  },
  {
    "id": 15,
    "system_exercise_id": 626,
    "english_hash": "e778bceacb77fb79331d14728fa660e8",
    "previous_uk_hash": "c935b628dd28ea5574ac9fad8079bff6",
    "previous_uk": "Виконуй рух контрольовано: for this exercise you will need access to a low pulley row machine with a v-bar. note: the v-bar will enable you to have a neutral grip where the palms of your hands face each other. to get into the starting position, first sit down on the machine and place your feet on the front platform or crossbar provided making sure that your knees are slightly bent and not locked.\nВиконуй рух контрольовано: lean over as you keep the natural alignment of your back and grab the v-bar handles.\nВиконуй рух контрольовано: with your arms extended pull back until your torso is at a 90-degree angle from your legs. your back should be slightly arched and your chest should be sticking out. you should be feeling a nice stretch on your lats as you hold the bar in front of you. this is the starting position of the exercise.\nВиконуй рух контрольовано: keeping the torso stationary, pull the handles back towards your torso while keeping the arms close to it until you touch the abdominals. breathe out as you perform that movement. at that point you should be squeezing your back muscles hard. hold that contraction for a second and slowly go back to the original position while breathing in.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Сядьте біля нижнього блока з V-подібною рукояткою. Поставте стопи на платформу або передбачений упор, залишивши коліна трохи зігнутими. V-подібна рукоятка дає змогу тримати долоні одна до одної.\nНахиліться вперед, зберігаючи природне положення спини, і візьміться за рукоятку.\nНа випрямлених руках відхиліться назад до прямого кута між тулубом і ногами. Зберігайте природний прогин у попереку та розправлені груди. У цьому положенні має відчуватися розтягнення найширших м’язів спини.\nНе рухаючи тулубом, на видиху підтягніть рукоятку до живота, ведучи лікті близько до тіла. Напружте м’язи спини й затримайтеся на секунду. На вдиху повільно випряміть руки та поверніться у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 16,
    "system_exercise_id": 826,
    "english_hash": "1ca428f71ced2ca528eb7893cf01b28a",
    "previous_uk_hash": "3f064bdaf18f696abcf1c32b2b979bb3",
    "previous_uk": "Виконуй рух контрольовано: attach a rope attachment to a high pulley and grab with a neutral grip (palms facing each other).\nВиконуй рух контрольовано: standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. the forearms should be pointing up towards the pulley as they hold the rope with the palms facing each other. this is your starting position.\nВиконуй рух контрольовано: using the triceps, bring the rope down as you bring each side of the rope to the side of your thighs. at the end of the movement the arms are fully extended and perpendicular to the floor. the upper arms should always remain stationary next to your torso and only the forearms should move. exhale as you perform this movement.\nВиконуй рух контрольовано: after holding for a second, at the contracted position, bring the rope slowly up to the starting point. breathe in as you perform this step.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Приєднайте канатну рукоятку до верхнього блока й візьміться за її кінці нейтральним хватом, долонями одна до одної.\nСтаньте рівно й трохи нахиліться вперед. Тримайте лікті біля тулуба. Передпліччя у вихідному положенні спрямовані вгору до блока.\nНа видиху розігніть руки, опускаючи канат і розводячи його кінці до боків стегон. У нижній точці руки випрямлені. Плечі й лікті залишайте нерухомими біля тулуба: рухаються лише передпліччя.\nЗатримайтеся на секунду, напружуючи трицепси. На вдиху повільно поверніть канат у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 17,
    "system_exercise_id": 448,
    "english_hash": "23ee81450de798864f7be14770dc68ca",
    "previous_uk_hash": "9638a4556889b75c02e6b49021dc5923",
    "previous_uk": "Виконуй рух контрольовано: adjust the machine lever to fit your height and lie face down on the leg curl machine with the pad of the lever on the back of your legs (just a few inches under the calves). tip: preferably use a leg curl machine that is angled as opposed to flat since an angled position is more favorable for hamstrings recruitment.\nВиконуй рух контрольовано: keeping the torso flat on the bench, ensure your legs are fully stretched and grab the side handles of the machine. position your toes straight (or you can also use any of the other two stances described on the foot positioning section). this will be your starting position.\nВиконуй рух контрольовано: as you exhale, curl your legs up as far as possible without lifting the upper legs from the pad. once you hit the fully contracted position, hold it for a second.\nВиконуй рух контрольовано: as you inhale, bring the legs back to the initial position. repeat for the recommended amount of repetitions.",
    "localized_uk": "Відрегулюйте тренажер під свій зріст і ляжте на нього животом униз. Валик має спиратися на задню поверхню гомілок трохи нижче литок. За можливості використовуйте тренажер із похилою, а не повністю горизонтальною лавою.\nПритисніть тулуб до лави, випряміть ноги й візьміться за бічні рукоятки. Спрямуйте стопи прямо або використайте іншу постановку, передбачену вашим варіантом вправи.\nНа видиху зігніть ноги якомога сильніше, не відриваючи стегна від опори. У верхній точці затримайтеся на секунду.\nНа вдиху повільно поверніть ноги у вихідне положення. Виконайте рекомендовану кількість повторень."
  },
  {
    "id": 18,
    "system_exercise_id": 483,
    "english_hash": "aa12f3a02a079a6350be52dbcb104576",
    "previous_uk_hash": "761145cfa26d69cb6b3975bdb2c8903d",
    "previous_uk": "Виконуй рух контрольовано: choose a flat bench and place a dumbbell on each side of it.\nВиконуй рух контрольовано: place the right leg on top of the end of the bench, bend your torso forward from the waist until your upper body is parallel to the floor, and place your right hand on the other end of the bench for support.\nВиконуй рух контрольовано: use the left hand to pick up the dumbbell on the floor and hold the weight while keeping your lower back straight. the palm of the hand should be facing your torso. this will be your starting position.\nВиконуй рух контрольовано: pull the resistance straight up to the side of your chest, keeping your upper arm close to your side and keeping the torso stationary. breathe out as you perform this step. tip: concentrate on squeezing the back muscles once you reach the full contracted position. also, make sure that the force is performed with the back muscles and not the arms. finally, the upper torso should remain stationary and only the arms should move. the forearms should do no other work except for holding the dumbbell; therefore do not try to pull the dumbbell up using the forearms.\nВиконуй рух контрольовано: lower the resistance straight down to the starting position. breathe in as you perform this step.\nВиконуй рух контрольовано: repeat the movement for the specified amount of repetitions.\nВиконуй рух контрольовано: switch sides and repeat again with the other arm.",
    "localized_uk": "Поставте горизонтальну лаву й покладіть гантелі по обидва боки від неї.\nПоставте праве коліно на край лави. Нахиліть тулуб уперед до паралелі з підлогою та зіпріться правою рукою на лаву.\nЛівою рукою підніміть гантель із підлоги. Утримуйте рівну спину, а долоню розверніть до тулуба.\nНа видиху підтягніть гантель угору до бічної поверхні грудей, ведучи лікоть близько до тіла. Не повертайте й не розгойдуйте тулуб. У верхній точці напружте м’язи спини; кистю лише утримуйте гантель.\nНа вдиху опустіть гантель вертикально вниз у вихідне положення.\nВиконайте потрібну кількість повторень.\nЗмініть бік і повторіть вправу іншою рукою."
  },
  {
    "id": 19,
    "system_exercise_id": 244,
    "english_hash": "284421e7b13c9b6eae28b43831cdcba9",
    "previous_uk_hash": "ed811b25b9e5ea056f72044b60b35150",
    "previous_uk": "Виконуй рух контрольовано: while holding a dumbbell in each hand, sit on a military press bench or utility bench that has back support. place the dumbbells upright on top of your thighs.\nВиконуй рух контрольовано: now raise the dumbbells to shoulder height one at a time using your thighs to help propel them up into position.\nВиконуй рух контрольовано: make sure to rotate your wrists so that the palms of your hands are facing forward. this is your starting position.\nВиконуй рух контрольовано: now, exhale and push the dumbbells upward until they touch at the top.\nВиконуй рух контрольовано: then, after a brief pause at the top contracted position, slowly lower the weights back down to the starting position while inhaling.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Сядьте на лаву зі спинкою, тримаючи по гантелі в кожній руці. Поставте гантелі вертикально на стегна.\nДопомагаючи собі стегнами, по черзі підніміть гантелі до рівня плечей.\nРозверніть кисті долонями вперед. Це вихідне положення для жиму.\nНа видиху вичавіть гантелі над головою, зближуючи їх у верхній точці.\nПісля короткої паузи на вдиху повільно опустіть гантелі до рівня плечей.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 20,
    "system_exercise_id": 604,
    "english_hash": "2699a8f0606a1196b384c912a467f7a0",
    "previous_uk_hash": "cbbc0cd38e3fa3ac8663befea5eaf102",
    "previous_uk": "Виконуй рух контрольовано: put a barbell in front of you on the ground and grab it using a pronated (palms facing down) grip that a little wider than shoulder width. tip: depending on the weight used, you may need wrist wraps to perform the exercise and also a raised platform in order to allow for better range of motion.\nВиконуй рух контрольовано: bend the knees slightly and keep the shins vertical, hips back and back straight. this will be your starting position.\nВиконуй рух контрольовано: keeping your back and arms completely straight at all times, use your hips to lift the bar as you exhale. tip: the movement should not be fast but steady and under control.\nВиконуй рух контрольовано: once you are standing completely straight up, lower the bar by pushing the hips back, only slightly bending the knees, unlike when squatting. tip: take a deep breath at the start of the movement and keep your chest up. hold your breath as you lower and exhale as you complete the movement.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Поставте штангу перед собою на підлогу й візьміться за гриф прямим хватом трохи ширше плечей, долонями вниз. За потреби використовуйте кистьові лямки, а для збільшення амплітуди — стійку підставку.\nТрохи зігніть коліна, тримайте гомілки вертикально, відведіть таз назад і зберігайте рівну спину.\nНа видиху підніміть штангу, розгинаючись у кульшових суглобах. Спина й руки залишаються рівними; рух має бути плавним, без ривків.\nІз вертикального положення опустіть штангу, відводячи таз назад і лише трохи згинаючи коліна, без присідання. На початку руху зробіть глибокий вдих і тримайте груди піднятими. Під час опускання затримайте дихання, а наприкінці підйому видихніть.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 21,
    "system_exercise_id": 644,
    "english_hash": "0872e90c31b33aa57854a8b325988b3c",
    "previous_uk_hash": "5744a0b7f9fd7377b2457f2da40fce51",
    "previous_uk": "Виконуй рух контрольовано: adjust the machine lever to fit your height and sit on the machine with your back against the back support pad.\nВиконуй рух контрольовано: place the back of lower leg on top of padded lever (just a few inches under the calves) and secure the lap pad against your thighs, just above the knees. then grasp the side handles on the machine as you point your toes straight (or you can also use any of the other two stances) and ensure that the legs are fully straight right in front of you. this will be your starting position.\nВиконуй рух контрольовано: as you exhale, pull the machine lever as far as possible to the back of your thighs by flexing at the knees. keep your torso stationary at all times. hold the contracted position for a second.\nВиконуй рух контрольовано: slowly return to the starting position as you breathe in.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Відрегулюйте тренажер під свій зріст і сядьте, притиснувши спину до спинки.\nПокладіть нижню частину гомілок на валик, розташувавши його трохи нижче литок. Зафіксуйте стегна верхнім упором трохи вище колін. Візьміться за бічні рукоятки, спрямуйте стопи прямо й випряміть ноги перед собою.\nНа видиху зігніть коліна та підтягніть валик якомога ближче до задньої поверхні стегон. Тулуб має залишатися нерухомим. Затримайтеся на секунду.\nНа вдиху повільно поверніться у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 22,
    "system_exercise_id": 309,
    "english_hash": "a78528870504edbd4999c98c61064aa6",
    "previous_uk_hash": "62b0710de50bab0d196cb80b2f06278b",
    "previous_uk": "Виконуй рух контрольовано: stand up with your torso upright and a dumbbell on each hand being held at arms length. the elbows should be close to the torso.\nВиконуй рух контрольовано: the palms of the hands should be facing your torso. this will be your starting position.\nВиконуй рух контрольовано: now, while holding your upper arm stationary, exhale and curl the weight forward while contracting the biceps. continue to raise the weight until the biceps are fully contracted and the dumbbell is at shoulder level. hold the contracted position for a brief moment as you squeeze the biceps. tip: focus on keeping the elbow stationary and only moving your forearm.\nВиконуй рух контрольовано: after the brief pause, inhale and slowly begin the lower the dumbbells back down to the starting position.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Станьте рівно з гантелями в опущених руках. Тримайте лікті близько до тулуба.\nРозверніть долоні до тулуба й зберігайте цей нейтральний хват протягом вправи.\nНе рухаючи плечима й ліктями, на видиху зігніть руки та підніміть гантелі до рівня плечей. Рухаються лише передпліччя. Напружте біцепси й зробіть коротку паузу у верхній точці.\nНа вдиху повільно опустіть гантелі у вихідне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 23,
    "system_exercise_id": 111,
    "english_hash": "24ea888c8e6d7aa9f51453c4bac6581e",
    "previous_uk_hash": "d124fc1da5e7281e6913e8f86058c7dc",
    "previous_uk": "Виконуй рух контрольовано: to get yourself into the starting position, place the pulleys on a high position (above your head), select the resistance to be used and hold the pulleys in each hand.\nВиконуй рух контрольовано: step forward in front of an imaginary straight line between both pulleys while pulling your arms together in front of you. your torso should have a small forward bend from the waist. this will be your starting position.\nВиконуй рух контрольовано: with a slight bend on your elbows in order to prevent stress at the biceps tendon, extend your arms to the side (straight out at both sides) in a wide arc until you feel a stretch on your chest. breathe in as you perform this portion of the movement. tip: keep in mind that throughout the movement, the arms and torso should remain stationary; the movement should only occur at the shoulder joint.\nВиконуй рух контрольовано: return your arms back to the starting position as you breathe out. make sure to use the same arc of motion used to lower the weights.\nВиконуй рух контрольовано: hold for a second at the starting position and repeat the movement for the prescribed amount of repetitions.",
    "localized_uk": "Установіть блоки вище рівня голови, виберіть вагу й візьміть рукоятки в обидві руки.\nЗробіть крок уперед, зводячи руки перед собою. Злегка нахиліть тулуб уперед.\nЗберігаючи невеликий згин у ліктях, на вдиху розведіть руки в сторони широкою дугою до відчуття розтягнення грудних м’язів. Не змінюйте положення тулуба й кут у ліктях: рух відбувається в плечових суглобах.\nНа видиху зведіть руки перед собою тією самою дугою, якою розводили їх.\nЗатримайтеся на секунду зі зведеними руками. Виконайте кількість повторень, передбачену програмою."
  },
  {
    "id": 24,
    "system_exercise_id": 222,
    "english_hash": "f1ddbfa05e1f9fd071e6b27e033dca30",
    "previous_uk_hash": "c66adabd8b994ffe4cfcac10a9bd5c1f",
    "previous_uk": "Виконуй рух контрольовано: lie down on a flat bench with a dumbbell in each hand resting on top of your thighs. the palms of your hands will be facing each other.\nВиконуй рух контрольовано: then, using your thighs to help raise the dumbbells up, lift the dumbbells one at a time so that you can hold them in front of you at shoulder width.\nВиконуй рух контрольовано: once at shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. the dumbbells should be just to the sides of your chest, with your upper arm and forearm creating a 90 degree angle. be sure to maintain full control of the dumbbells at all times. this will be your starting position.\nВиконуй рух контрольовано: then, as you breathe out, use your chest to push the dumbbells up. lock your arms at the top of the lift and squeeze your chest, hold for a second and then begin coming down slowly. tip: ideally, lowering the weight should take about twice as long as raising it.\nВиконуй рух контрольовано: repeat the movement for the prescribed amount of repetitions of your training program.",
    "localized_uk": "Ляжте на горизонтальну лаву з гантелями, попередньо розташованими на стегнах. Долоні спочатку спрямовані одна до одної.\nДопомагаючи собі стегнами, по черзі підніміть гантелі та розташуйте їх приблизно на ширині плечей.\nРозверніть долоні вперед. Гантелі мають бути по боках грудей, а кут між плечем і передпліччям — приблизно 90°. Утримуйте гантелі під контролем.\nНа видиху вичавіть гантелі вгору, напружуючи грудні м’язи. У верхній точці випряміть руки й затримайтеся на секунду, після чого повільно опустіть вагу. Опускання має тривати приблизно вдвічі довше, ніж підйом.\nВиконайте кількість повторень, передбачену програмою."
  },
  {
    "id": 25,
    "system_exercise_id": 267,
    "english_hash": "194dbfd41df614c5c4fc010c3c018635",
    "previous_uk_hash": "3aafa8afcd885343c5e49bf21545ff32",
    "previous_uk": "Виконуй рух контрольовано: facing a high pulley with a rope or dual handles attached, pull the weight directly towards your face, separating your hands as you do so. keep your upper arms parallel to the ground.",
    "localized_uk": "Станьте обличчям до верхнього блока з канатом або двома рукоятками. Потягніть рукоятки до обличчя, одночасно розводячи кисті в сторони. Лікті тримайте на рівні плечей."
  },
  {
    "id": 26,
    "system_exercise_id": 171,
    "english_hash": "a61d9b6391001939ec9463c2802d1770",
    "previous_uk_hash": "0e7e5fca161ce26ea87ff9387f3170b8",
    "previous_uk": "Виконуй рух контрольовано: lie back on a flat bench. using a close grip (around shoulder width), lift the bar from the rack and hold it straight over you with your arms locked. this will be your starting position.\nВиконуй рух контрольовано: as you breathe in, come down slowly until you feel the bar on your middle chest. tip: make sure that - as opposed to a regular bench press - you keep the elbows close to the torso at all times in order to maximize triceps involvement.\nВиконуй рух контрольовано: after a second pause, bring the bar back to the starting position as you breathe out and push the bar using your triceps muscles. lock your arms in the contracted position, hold for a second and then start coming down slowly again. tip: it should take at least twice as long to go down than to come up.\nВиконуй рух контрольовано: repeat the movement for the prescribed amount of repetitions.\nВиконуй рух контрольовано: when you are done, place the bar back in the rack.",
    "localized_uk": "Ляжте на горизонтальну лаву й візьміться за гриф вузьким хватом, приблизно на ширині плечей. Зніміть штангу зі стійок і тримайте її над собою на випрямлених руках.\nНа вдиху повільно опустіть штангу до середини грудей. На відміну від звичайного жиму, тримайте лікті близько до тулуба, щоб більше навантажити трицепси.\nПісля секундної паузи на видиху вичавіть штангу вгору, напружуючи трицепси. Випряміть руки й затримайтеся на секунду. Опускайте штангу щонайменше вдвічі повільніше, ніж підіймаєте.\nВиконайте кількість повторень, передбачену програмою.\nЗавершивши підхід, поверніть штангу на стійки."
  },
  {
    "id": 27,
    "system_exercise_id": 52,
    "english_hash": "1e9fe7d87b30fb3553b660eb87e41519",
    "previous_uk_hash": "7e3af769f4febb43797c24ad56117864",
    "previous_uk": "Виконуй рух контрольовано: begin seated on the ground with a bench directly behind you. have a loaded barbell over your legs. using a fat bar or having a pad on the bar can greatly reduce the discomfort caused by this exercise.\nВиконуй рух контрольовано: roll the bar so that it is directly above your hips, and lean back against the bench so that your shoulder blades are near the top of it.\nВиконуй рух контрольовано: begin the movement by driving through your feet, extending your hips vertically through the bar. your weight should be supported by your shoulder blades and your feet. extend as far as possible, then reverse the motion to return to the starting position.",
    "localized_uk": "Сядьте на підлогу спиною до лави та розташуйте штангу поперек ніг. М’яка накладка на гриф або товстий гриф допоможуть зменшити тиск і дискомфорт.\nПідкотіть штангу до верхньої частини стегон, біля таза. Зіпріться верхньою частиною спини на лаву так, щоб лопатки були біля її краю.\nВідштовхуючись стопами від підлоги, підніміть таз і штангу вгору, розгинаючись у кульшових суглобах. Опора залишається на стопах і верхній частині спини. Досягнувши верхньої точки, опустіть таз у вихідне положення."
  },
  {
    "id": 28,
    "system_exercise_id": 733,
    "english_hash": "02dc40aee563fc1a7d025d6b48077197",
    "previous_uk_hash": "cb89cd92b4ae3ef0aaf74c94291dc17c",
    "previous_uk": "Виконуй рух контрольовано: position yourself into a staggered stance with the rear foot elevated and front foot forward.\nВиконуй рух контрольовано: hold a dumbbell in each hand, letting them hang at the sides. this will be your starting position.\nВиконуй рух контрольовано: begin by descending, flexing your knee and hip to lower your body down. maintain good posture througout the movement. keep the front knee in line with the foot as you perform the exercise.\nВиконуй рух контрольовано: at the bottom of the movement, drive through the heel to extend the knee and hip to return to the starting position.",
    "localized_uk": "Поставте одну стопу попереду, а задню — на підвищення.\nТримайте по гантелі в кожній руці, опустивши руки вздовж тіла.\nОпускайтеся вниз, згинаючи коліно й кульшовий суглоб передньої ноги. Зберігайте рівне положення тулуба та спрямовуйте переднє коліно в той самий бік, що й стопу.\nІз нижньої точки відштовхніться п’ятою передньої ноги та випряміть її, повертаючись у вихідне положення."
  },
  {
    "id": 29,
    "system_exercise_id": 790,
    "english_hash": "539b2f473d2e42b2303bb0600a2245b6",
    "previous_uk_hash": "8970c58a2154d7cb5741620935a4e9f1",
    "previous_uk": "Виконуй рух контрольовано: grasp a bar using an overhand grip (palms facing down). you may need some wrist wraps if using a significant amount of weight.\nВиконуй рух контрольовано: stand with your torso straight and your legs spaced using a shoulder width or narrower stance. the knees should be slightly bent. this is your starting position.\nВиконуй рух контрольовано: keeping the knees stationary, lower the barbell to over the top of your feet by bending at the hips while keeping your back straight. keep moving forward as if you were going to pick something from the floor until you feel a stretch on the hamstrings. inhale as you perform this movement.\nВиконуй рух контрольовано: start bringing your torso up straight again by extending your hips until you are back at the starting position. exhale as you perform this movement.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Візьміться за гриф прямим хватом, долонями вниз. Для роботи з великою вагою за потреби використовуйте кистьові лямки.\nСтаньте рівно, поставивши стопи на ширині плечей або трохи вужче. Коліна залишайте злегка зігнутими.\nНе змінюючи кута в колінах, на вдиху нахиліться в кульшових суглобах і опустіть штангу над стопами. Тримайте спину рівною. Нахиляйтеся до відчуття розтягнення задньої поверхні стегон.\nНа видиху розігніться в кульшових суглобах і поверніть тулуб у вертикальне положення.\nВиконайте рекомендовану кількість повторень."
  },
  {
    "id": 30,
    "system_exercise_id": 815,
    "english_hash": "84cc4e52038a6ee23cabef77532b7606",
    "previous_uk_hash": "2e3261d296322fc20fc2b57c5e70a916",
    "previous_uk": "Виконуй рух контрольовано: to begin, sit down on the abductor machine and select a weight you are comfortable with. when your legs are positioned properly, grip the handles on each side. your entire upper body (from the waist up) should be stationary. this is the starting position.\nВиконуй рух контрольовано: slowly press against the machine with your legs to move them away from each other while exhaling.\nВиконуй рух контрольовано: feel the contraction for a second and begin to move your legs back to the starting position while breathing in. note: remember to keep your upper body stationary to prevent any injuries from occurring.\nВиконуй рух контрольовано: repeat for the recommended amount of repetitions.",
    "localized_uk": "Сядьте у тренажер для розведення ніг і виберіть посильну вагу. Правильно розташуйте ноги на упорах та візьміться за бічні рукоятки. Тулуб має залишатися нерухомим.\nНа видиху повільно розведіть ноги, долаючи опір тренажера.\nЗатримайтеся на секунду, відчувши напруження м’язів. На вдиху повільно зведіть ноги у вихідне положення, не рухаючи тулубом.\nВиконайте рекомендовану кількість повторень."
  }
]
$translations$::jsonb) AS changes(
    id bigint,
    system_exercise_id bigint,
    english_hash text,
    previous_uk_hash text,
    previous_uk text,
    localized_uk text
);

DO $check$
BEGIN
    IF (SELECT count(*) FROM coach_exercise_uk_instruction_changes) <> 30
       OR (SELECT count(DISTINCT id) FROM coach_exercise_uk_instruction_changes) <> 30 THEN
        RAISE EXCEPTION 'Expected 30 distinct reviewed translations';
    END IF;

    IF EXISTS (
        SELECT 1 FROM coach_exercise_uk_instruction_changes t
        LEFT JOIN public.coach_exercise c ON c.id = t.id AND c.coach_id = 92233722
        WHERE c.id IS NULL
           OR c.system_exercise_id IS DISTINCT FROM t.system_exercise_id
           OR md5(c.instructions->>'en') IS DISTINCT FROM t.english_hash
           OR md5(c.instructions->>'uk') IS NULL
           OR md5(c.instructions->>'uk') NOT IN (t.previous_uk_hash, md5(t.localized_uk))
    ) THEN
        RAISE EXCEPTION 'Coach exercise identity or instruction content changed; review before applying translations';
    END IF;
END;
$check$;

UPDATE public.coach_exercise c
SET instructions = jsonb_set(c.instructions, '{uk}', to_jsonb(t.previous_uk))
FROM coach_exercise_uk_instruction_changes t
WHERE c.id = t.id AND c.coach_id = 92233722;

COMMIT;

