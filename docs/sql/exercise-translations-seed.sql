-- Vorübersetzte Übungen (EN/ES/FR/TR) für die ersten 46 Übungen.
-- Erst docs/sql/exercise-translations.sql ausführen, danach diese Datei, beides im Supabase-Dashboard unter "SQL Editor".
-- Ändert sich der deutsche Text einer Übung, zeigt die App wieder Deutsch, bis neu übersetzt wurde.
insert into exercise_translations (exercise_id, lang, name, description, material, source_hash) values
('f3866707-af9d-4ed1-b393-50a0cc81285a','en','Transition 1v1 to 3v3','On a small pitch, two teams line up next to a goal each. Team 1 first plays a pass to the other side and a 1v1 is played out towards the goals. As soon as a player has scored, a second player from the other team joins and they may counter-attack. If these two now score at the opposite end, a player from the first team fills up to a 2v2 and attacks again. This continues up to a 3v3.',null,'4190870682'),
('1a3ceb79-1ce8-423a-a805-bfebd983091f','en','Chaos Ball','Two teams play against each other. Each team has its own ball, which is served from behind the baseline. Depending on team size, the server then either joins the court or not.

Both teams try to play their ball into the opponent''s court with a maximum of three volleyball contacts. All volleyball techniques are allowed as long as nobody jumps.

If a team makes a mistake with its ball, the other ball must be played on. Meanwhile, the first ball may be served again. If both teams make a mistake at the same time, play continues as well.

A point only counts when both balls are out of play and one team has won both rallies. As long as at least one ball is in play, play continues.

After every point, both teams rotate one position clockwise as in volleyball. Play continues until one team reaches 15 points.',null,'1938647052'),
('1f013e01-2687-4e29-818a-2897d63be1a0','en','Two-Touch','Two players play short lobbed balls to each other over a distance of two to three metres. After each pass the ball may bounce once on the ground.',null,'2936129712'),
('e6edd7ef-f10b-47ae-a372-69d7d6cceadd','en','King''s Tournament / Champions League','At least two pitches are set up (more pitches also work). Several rounds are played, and after each round the winning team moves up one pitch and the losing team moves down one. At the end, the team that wins on the highest pitch after the last round has won.
Play is on small pitches with team sizes of 3-6 players.',null,'597754413'),
('eb9e5e8c-fecb-4b8f-bf65-0022623a8f03','en','Sprint - Basic Curved Runs','Unlike purely linear sprints, a change of direction is built in here, which is closer to the game. It has to be run through at top speed.
To warm up, flat changes of direction should be run first, followed by increasingly steeper ones. For 10 metres of sprint distance, one minute of rest should be planned.',null,'2377859693'),
('05b13b80-92a8-4653-87aa-b1d8d8a0ea4c','en','Basic Endurance','Players run laps around the pitch, with each side assigned specific tasks. The aim is to reproduce the uneven running pattern of a football match at relatively low intensity and at the same time build basic endurance. This kind of load is suitable when players return from a longer injury and cannot yet take part in general team training. The whole exercise is run; between the yellow cones there are two acceleration runs, and the last section after the poles can be walked.',null,'2009530533'),
('b93fa1ed-c828-4132-af65-47d6f2195d83','en','Defend the Ball','Each child has a ball at their feet in a marked-out area. For every four children with a ball there is one child without a ball (the chaser). The children without a ball try to win a ball, whereupon the child who lost the ball becomes the new chaser. A child who has just won the ball may not be attacked again immediately. The size of the area can be flexibly adapted to the number of children.',null,'402007131'),
('d0fef651-0667-47de-9456-d540ac5ec893','en','Tournament','A mini tournament is held on three small pitches with different goals. There are mini goals with a shooting zone, pole goals that you have to dribble through to score points, and regular youth goals for free play.',null,'3994032939'),
('c1cdb233-696d-4f1c-a230-aac0f263a788','en','Full-Sized Game 11 vs. 11','A regulation full-sized game on the whole pitch.',null,'944069680'),
('279cd21a-1626-49b1-baf5-a4050091e081','en','3-Beat Rhythm Warm-Up','A group of three warms up perpendicular to the net. Everyone is on one side of the net, nobody plays over the net. One position is at the net, one at any chosen distance, perpendicular to the net, further back in the court. On one position there is one player, on the other two stand one behind the other. The front one of the two has a ball. The first contact is played to the player opposite with a set (overhead pass), and the player runs after their ball. Now the ball is to be played back and forth between the positions in a 3-beat rhythm (set - attack - defence). After the attack and defence actions, however, the respective player stays where they are and only runs after their own ball if they made the setting contact.

Notes:
Calling out the contacts in the group of three aloud helps to stay in rhythm.

At first all three contacts can also be set. Then the defence contact can be a forearm pass (bump) and the attack contact set more and more sharply. With sufficient accuracy of the attacker and sufficient defensive skills of the defender, the ball can then be hit lightly. Here, too, the hitting power can then be increased.

Groups of three are ideal. Depending on numbers, one or more groups of four are possible. With a total group size of 5, a group of five also works.

Variations:
Only run after the attack.
Only run after the defence.',null,'553913924'),
('7fe76916-0516-4274-980a-0fd33000e3bc','en','Playing Through the Centre','Two small teams play against each other. In the middle of the pitch a 2x2 metre diamond is set up. A child must be passed to inside this diamond before a shot on goal can happen. After a loss of possession the task starts again.
The overall difficulty can be increased by also specifying a minimum number of passes.
Difficulty is reduced if the diamond only has to be played through.',null,'3447056295'),
('b6c1bad9-9579-4d22-a624-af22fc90affc','en','Rondo - Basic','In a marked-out area, 4v1 is played. When the person in the middle touches the ball, they may swap with the person who played the ball last.
Difficulty can be increased by limiting the ball contacts per person.',null,'3942760811'),
('5d922500-778b-4b5b-a41f-f606dde20eea','en','Power Play','One team lines up next to the big goal (defenders) and the second team (attackers) spreads out over five positions between the mini goals. The first team fields two defenders and the second three attackers. The game starts with a first pass from the outside to one of the attackers. The attackers then have to get a shot away. If the goalkeeper holds the ball or the defenders win the ball, they can themselves shoot at the mini goals.
As soon as a ball is out or in the goal, the next ball is played in directly from the outside. A total of five balls are played in, then the teams line up again. Offside applies.',null,'3430033535'),
('9005e150-91fe-48c4-bbed-f1d9ac2b47fd','en','Relay Race','The group is split into teams of three. The distance between the cones is 10 metres and each team gets a lane. On a command, the first person of each team runs around the opposite cone and high-fives the next person on the way back.
A wide variety of movement forms should be used.
E.g.:
1st round sprint
2nd round backwards
3rd round skipping
4th round crawling
5th round forward roll
The aim is to cover as many different movement patterns as possible.',null,'1876451790'),
('ab44ea8a-6310-4e52-8552-f7252fcd8968','en','Colour Game','One person stands at the start cone. The coach calls four colours in a row, and these have to be run in that order at maximum speed. After each cone, the starting cone must be touched before the next one is run to. The distance is approx. 3-4 metres, followed by at least 2 minutes of rest after the load. Each person should run the exercise three times.',null,'2268931555'),
('9d6e24ea-cc6e-4bde-a520-ffcd48d7330e','en','Passing Variation','In three marked-out areas there is a group in each, passing the ball back and forth. In the first area only one touch is allowed, in the second two compulsory touches, and in the third area only the weaker foot is used. These manipulations can be varied as you like. After a few minutes the areas rotate.',null,'2442907311'),
('e72fcf5f-277f-4f0b-a354-9c2e7a32854c','en','Street Football','Set up as many mini pitches as possible and let the children play freely 1v1 and 2v2. Play can be towards mini goals, rebounders and dribbling lines. After a few minutes everyone swaps around.',null,'36095456'),
('b8ae15e7-67fc-4489-90e4-f8df03834992','en','Passing Variation + Through Ball','In three marked-out areas there is a group in each, passing the ball back and forth. In the first area only one touch is allowed, in the second two compulsory touches, and in the third area only the weaker foot is used. These manipulations can be varied as you like. After a few minutes the areas rotate.
Between area one and area three a ball must be passed back and forth at the same time, without disturbing the game in the middle area.
A simple way to make it easier is to increase the size of the areas.',null,'4182186136'),
('7fb62790-7c8e-40bf-b36f-a8bc000e10bd','en','Run in Behind with Ball','The two players face each other. Five cones are lined up between them. The attacking child must touch one of the cones with their hand and then run around the cones in the opposite direction. The defending child must touch the same cone and then has to defend. From the outside a deep pass is played into the run and the attacking child tries to finish successfully. The distance between the goal and the row of cones should be at least 15 m. The roles switch after each round.',null,'249638177'),
('2275c976-600e-414b-b14d-76bff5b5d4ee','en','Double Penalty Area Crosses','Two teams line up next to the goals, with further players of the teams on the left and right wings to deliver crosses. With a starting movement out wide, the first person runs into the penalty area and receives a cross. After the finish they must immediately switch. From the other side a cross comes for a person of the other team, and this time the finish is in a 1v1. This can be varied up to 5v5. After four crosses at the latest, everyone lines up again.',null,'1815490176'),
('1f4c1877-1ecd-4351-838a-eb3a306e6ce5','en','Three-Colour Game','There are three teams of equal size. Two teams (A + B) always play against the third (C). The aim of the two teams in possession is to keep the ball in their own ranks for as long as possible. The defending team tries to win the ball. As soon as team C wins the ball, the team that lost the ball moves into the middle. This constantly changes the line-up of the two teams in possession and the defenders.',null,'1451136951'),
('923a37e9-08e8-4380-a22c-2e28005bf531','en','Playing Down the Wings','Two small teams play against each other. Triangles are set up on the sides of the pitch. A child must be passed to inside these triangles before a shot on goal can happen. After a loss of possession the task starts again.
The overall difficulty can be increased by also specifying a minimum number of passes.
Difficulty is reduced if the triangle only has to be played through.',null,'1378965568'),
('cac005c6-222d-47ed-be58-ed74bc813f51','en','Rondo - Variation','Four rondo areas are set up. Play is normal on three of the four; the fourth area is a rest area. As soon as a mistake happens in one of the active areas and a child would have to go in the middle, they sprint to the rest area and are in the middle there. That creates a new rest area. The next child runs there after a mistake. This results in constant rotation between the areas.',null,'1820346571'),
('79a9de45-87d9-4f09-96fc-687f988bf068','en','Ball Familiarisation','Each child has a ball at their feet and dribbles within a marked-out area. From the outside, commands about the type of ball control can be called for more variety.',null,'517391235'),
('b069d6fd-df00-4cdc-b0c1-e516e79a68dc','en','Chasing the Ball without Goalkeepers','At each end of the pitch there are two mini goals. Cones are placed at regular intervals on the sidelines, each with a ball on it. If a ball is played out or shot wide of the goal, the person who touched it last has to run after it. In the meantime the other team can continue playing with another ball with a numerical advantage. Only when the retrieved ball is on the empty cone are both teams complete again.',null,'630742069'),
('bea6ca37-a73a-472e-8d8b-7a5b7298401b','en','Game with One Goalkeeper','The pitch has one goal with a goalkeeper at one end and two mini goals at the other end. After every goal the team with the goalkeeper changes. That is, if team A hits one of the mini goals, play continues without a kick-off and they get the ball again. However, they now have to attack the goal with the goalkeeper.',null,'2215043325'),
('89852b73-1479-48da-b4f5-6e138e8fed66','en','Tug of War','Two teams play against each other. The coach feeds in a free ball (alternatively an attack ball), which is played out. Position-specific play is welcome here.

There is a shared scoreboard that starts at 3. One team counts up, the other down. If one team reaches 6 or the other reaches 0, it gets the chance for a Big Point. For this it performs a serve. If the serving team scores a point from it, the team gets a Big Point. Otherwise nothing happens and the game restarts at 3.

After every serve everyone rotates. The game ends as soon as one team has reached 5 Big Points.',null,'373236717'),
('2ce79707-9eb3-4749-a0df-4021fa9c9851','en','Large Positional Game','The teams line up in a game-like formation. The attacking team, with a numerical advantage, tries to keep the ball in its own ranks. The defending team tries to win the ball and get a shot away. After a loss of possession the aim is to win the ball back as quickly as possible. The attacking team can also have a chance to finish.',null,'1813904992'),
('ce8dd980-25d1-4352-8bff-9197f468cc23','en','Rugby','There are two end zones. The team with the ball tries to bring the ball into the opponent''s end zone through passes. The defending team tries to prevent this. The basic principles of rugby apply: the ball may only be passed backwards with the hands, and an opponent may only be tackled with their back to their own end zone. The intensity can be greatly manipulated through the size of the pitch. A larger pitch means higher speeds, more space and harder duels. A small pitch brings more duels but less hardness in contact.',null,'3121117387'),
('8e57031b-7d9d-4f56-86a3-645868d436c4','en','Sprint - Basics','The players are confronted with linear sprint training for the first time. The focus is on acceleration and movement patterns. Distances are 15 m at most. One minute of rest per 10 m of sprinted distance!
3x5 metres acceleration
3x10 metres sprint
2x15 metres sprint
The exercise can be run as a 1v1 competition.',null,'384031759'),
('8b10491b-a6dc-4c8c-9ff6-c8dc79f1128b','en','Passing Square','For every two players a 1x1 metre square is set up. The players pass the ball straight through two sides of the square. The person who receives the ball then takes it to the left or right so that the next pass can be played through a different gap.
The complexity is easy to control via the number of ball contacts. Once the passing flows, you can switch to a competition and try to fool the other person.',null,'1584416323'),
('64480267-1b1e-448e-bf4d-90a70d4cacf5','en','Start & Stop','The players start one after another with a maximum acceleration to the first cone and must stop in front of it to touch it. This is followed by a change of direction around the pole and a new acceleration to the next cone. Repeat this sequence four times. The distance for the acceleration is 5 metres, with at least 1 minute of rest after each run.
The exercise should be run 3-4 times.',null,'535091654'),
('ea74cde0-11b7-40bd-a27d-41f389a2931b','en','Small Positional Game','The team with the numerical advantage lines up in the pitch in a game-like formation and tries to keep the ball in its own ranks. The team at a disadvantage tries to win the ball and find a quick finish. After a loss of possession the aim is to win the ball back as quickly as possible.',null,'3347230571'),
('275d86b0-4b2e-48d2-bfe8-467b57a918dc','en','Passing Channel','The pitch is divided into two halves. In the middle there is a 2-metre-wide strip. The attacking team spreads evenly across both halves and the defending team lines up in the strip. The attacking team tries to pass the ball through the middle to the other side while the defenders want to prevent this. The teams swap at regular intervals.',null,'309269966'),
('9b2ecc33-59a3-4322-9c4b-1b1cd6e5176e','en','Duels - Tag','The players are split in a 4/1 ratio. The 4 players have a ball and dribble in a given space. The person without a ball tries to win a ball through duels. If successful, the person who lost the ball becomes the new chaser. The game scales easily in a ratio of 4/1 or 3/1.',null,'3800365255'),
('0317f4df-5feb-4743-b294-a7749316dd14','en','Football Tennis','Mark out areas with cones and set up a barrier in the middle made of tall cones, a net, or two poles with a string between them. Play is 1v1 or 2v2. The ball must be played to the other half as a drop kick. The ball may bounce once on the ground and you have three touches to return it.
Easy regression of the exercise: increase the number of bounces.',null,'9120331'),
('29256485-0fb0-46fa-886c-8a2c4a1f8a52','en','Tag without a Ball','The players line up opposite each other at the cones. The attacking side must run through both cone gates on the same side without being touched by the defending side. The defending side must run through the diagonal cone gate and then defend the free cone gate. The cone gates are approx. 10 m apart.',null,'3741258872'),
('7ac86327-7851-491c-a757-b55777b771c4','en','Double Penalty Area','Play on a pitch twice the size of the penalty area. After every goal, the team that conceded is swapped out.',null,'675238139'),
('c9f40379-9dcb-4997-8053-0fabf40b9ec8','en','2 vs 2 and 1 vs 1','Set-up: Two areas (approx. 25 x 20 m), area 2 with a halfway line and mini goals (4 players), area 3 with a goal (14 players in rotation).

Procedure, area 2 (1 vs 1): The first player dribbles into the area, performs a feint and finishes into one of the mini goals before the halfway line. Then they do a forward roll (or briefly sit on the ground and stand up again) before becoming the defender against the next player. The next player starts at the same time as the finish of the one before. Goals only count after dribbling over the halfway line. If the defender wins the ball, they counter on the mini goals opposite.

Procedure, 2 vs 2 with shot clock: The coach passes to the pair of attackers, who start immediately with the ball and should finish within 10 seconds (do not count every second aloud). If the defenders win the ball, they counter on the goal opposite. At most one transition moment.',null,'267137865'),
('f55eadcf-5cd9-490c-b945-818b424832c4','en','Ball Skills with Running Drills','Set-up: A hybrid pitch. Four teams of 5 players each, each team has 2 balls.

Procedure: One ball is passed within the team, the other is thrown. After their pass, the passer runs around one of the outer cones and incorporates running drills (heel flicks, high knees, side steps, cross steps …). If a ball is played out of the area, everyone does a set stabilisation exercise.

Variations: Specify contact restrictions. All balls lie on the ground; on command one team becomes the “ball hunters” and tries to pass all the opposing balls into the goal as quickly as possible; anyone who has lost both balls supports the hunters.',null,'3040084707'),
('6bcc088a-ac63-4d1a-80bd-797986a6192b','en','Feinting and Cutting Off in the Triangle','Set-up: Mark seven triangles (approx. 15 x 4 m) with cones A, B, C; at cone A, 2 players with a ball stand at each.

Procedure: One player “pulls” the ball back and forth while standing at cone A, alternating with the right inside, right sole, left inside and left sole. The other dribbles from A to B, performs a feint and dribbles on to C. There they cut the ball off and dribble back to B, feint again and dribble to A. Switch tasks after 45 seconds.

Variation: The player at A uses the outside of the foot instead of the inside.

Coaching: Alternate the dribbling foot. Build in a change of pace after the feint. Let them vary the feint and the cut-off movement themselves, which encourages creativity. The second player does not wait but trains ball handling.

Source: after the German football training philosophy (DFB, 2024), p. 60. Own description and sketch.',null,'3796896325'),
('b63a19ba-a826-4ccc-b6b6-ff8004422c86','en','Tag Game “Great White Shark”','Set-up: Two areas (approx. 20 x 16 m) side by side with a strip of “deep sea” in between. 2 children are “great white sharks” (chasers) in the deep sea, all others are fish and start in the “shallow sea” (area 1).

Procedure: The fish try to get past the sharks through the deep sea into the other area. Anyone who is caught also becomes a shark. If the sharks outnumber the fish, the game starts again with 2 new chasers.

Variations: Each child has a ball and dribbles past the sharks. The fish lay their “eggs” (balls) at the end of the area.',null,'1221973302'),
('19dc60de-d8ae-4c79-bafe-da6df7c1e2c3','en','Ball Raid','Set-up: One area (approx. 20 x 16 m). Two teams of 6 children each stand on the opposite sidelines (“pirate ships”). Behind each sideline lie 8 balls (or bibs/cones) as “pirate treasure”.

Procedure: On command the children run through the “water” to the enemy ship, pick up a treasure there and dribble it back to their own ship. Which team has more balls on its side after one minute?',null,'2019258847'),
('29130546-a9a3-49cb-9486-3714bbe8186c','en','Choosing a Side','The players face each other in the starting position approx. 12 metres apart. The people on one side have the ball and pass it straight to the first person of the other group. In the middle between the groups there are cone gates on the left and right. The person with the ball wants to dribble through one of them. The first person tries to defend. As soon as the person with the ball has dribbled through one of the two cone gates, the next round can begin.',null,'2631870687'),
('f3ef565d-cf88-4eb2-a919-93d320cd4f16','en','Treasure Hunters (Tag Game with Ball)','Set-up: One area approx. 25 x 20 m. 15 children have a football at their feet, 3 are “treasure hunters” and hold a different kind of ball (not a football) in their hands.

Procedure: The treasure hunters try to knock away the other children''s balls (the “treasures”) with their balls. The others dribble around and shield their treasure. If a treasure hunter hits a ball, the child concerned also becomes a treasure hunter. The last 3 children with a treasure have won. Play until everyone has been a treasure hunter once.',null,'1954596186'),
('e005f340-9b09-4320-95d0-d25f2d835ea4','en','Hexagon Game with Rotating Attacking Rights (Two Areas)','Set-up: Two hybrid areas, each approx. 33 m deep (double penalty area) and 25 m wide, each with one youth goal and 2 mini goals, balls between the mini goals.

Area 1: Move the corner cones inwards so that a hexagon is formed. 4 against 4 in the area plus 2 diagonal-deep feeders each (2 contacts). Goals count once, and double after a cross from the outside.

Area 2: 3 + goalkeeper against 3 with rotating attacking rights. The attackers start from the ball depot between the mini goals and try to finish at the goal with the goalkeeper. If the defenders win the ball, they counter on the mini goals and, if successful, turn the attacking rights around.

Organisation: After 6 minutes each, switch areas (3 players per team change), 4 rounds so that everyone has played on both areas.',null,'1460176138'),
('f3866707-af9d-4ed1-b393-50a0cc81285a','es','Transición 1c1 hasta 3c3','En un campo reducido, dos equipos se colocan junto a una portería cada uno. El equipo 1 juega primero un pase al otro lado y se juega un 1c1 hacia las porterías. En cuanto un jugador marca, se une un segundo jugador del otro equipo y puede contraatacar. Si estos dos marcan ahora en la portería contraria, un jugador del primer equipo completa a un 2c2 y se vuelve a atacar. Esto continúa hasta llegar a un 3c3.',null,'4190870682'),
('1a3ceb79-1ce8-423a-a805-bfebd983091f','es','Balón caos','Dos equipos juegan uno contra otro. Cada equipo tiene su propio balón, que se saca desde detrás de la línea de fondo. Según el tamaño del equipo, quien saca entra después en el campo o no.

Ambos equipos intentan jugar su balón al campo contrario con un máximo de tres contactos de voleibol. Se permiten todas las técnicas de voleibol, siempre que no se salte.

Si un equipo comete un error con su balón, debe seguir jugándose el otro balón. Mientras tanto, el primer balón puede volver a sacarse. Si ambos equipos cometen un error a la vez, también se sigue jugando.

Un punto solo cuenta cuando ambos balones ya no están en juego y un equipo ha ganado los dos intercambios. Mientras al menos un balón esté en juego, se sigue jugando.

Tras cada punto, ambos equipos rotan una posición en el sentido de las agujas del reloj, como en el voleibol. Se juega hasta que un equipo alcance 15 puntos.',null,'1938647052'),
('1f013e01-2687-4e29-818a-2897d63be1a0','es','Dos toques','Dos jugadores se pasan balones cortos por alto a una distancia de dos a tres metros. Tras cada pase, el balón puede botar una vez en el suelo.',null,'2936129712'),
('e6edd7ef-f10b-47ae-a372-69d7d6cceadd','es','Torneo del rey / Champions League','Se montan al menos dos campos (también funciona con más campos). Se juegan varias rondas y, tras cada ronda, el equipo ganador sube un campo y el perdedor baja un campo. Al final gana el equipo que gane en el campo más alto tras la última ronda.
Se juega en formato de campo reducido con equipos de 3 a 6 jugadores.',null,'597754413'),
('eb9e5e8c-fecb-4b8f-bf65-0022623a8f03','es','Sprint: carreras en curva, básico','A diferencia de los sprints puramente lineales, aquí se incluye un cambio de dirección, más cercano al juego. Hay que recorrerlo a máxima velocidad.
Para calentar, primero deben hacerse cambios de dirección suaves y después cada vez más cerrados. Para 10 metros de distancia de sprint debe preverse un minuto de pausa.',null,'2377859693'),
('05b13b80-92a8-4653-87aa-b1d8d8a0ea4c','es','Resistencia de base','Se corren vueltas alrededor del campo, y cada lado tiene tareas determinadas. El objetivo es reproducir, con una intensidad relativamente baja, el comportamiento de carrera irregular de un partido de fútbol y construir al mismo tiempo la resistencia de base. Este tipo de carga es adecuado cuando los jugadores vuelven tras una lesión larga y aún no pueden participar en el entrenamiento general del equipo. Se corre todo el ejercicio; entre los conos amarillos hay dos aceleraciones y el último tramo tras las picas puede hacerse caminando.',null,'2009530533'),
('b93fa1ed-c828-4132-af65-47d6f2195d83','es','Defender el balón','Cada niño tiene un balón en los pies dentro de un campo delimitado. Por cada cuatro niños con balón hay un niño sin balón (el perseguidor). Los niños sin balón intentan conseguir un balón, con lo que el niño que lo perdió se convierte en el nuevo perseguidor. A un niño que acaba de ganar el balón no se le puede atacar de inmediato. El tamaño del campo puede adaptarse con flexibilidad al número de niños.',null,'402007131'),
('d0fef651-0667-47de-9456-d540ac5ec893','es','Torneo','Se organiza un minitorneo en tres campos reducidos con distintas porterías. Hay miniporterías con zona de tiro, porterías de picas por las que hay que regatear para conseguir puntos y porterías juveniles normales para el juego libre.',null,'3994032939'),
('c1cdb233-696d-4f1c-a230-aac0f263a788','es','Partido grande 11 contra 11','Un partido grande reglamentario en todo el campo.',null,'944069680'),
('279cd21a-1626-49b1-baf5-a4050091e081','es','Calentamiento al ritmo de 3','Un grupo de tres practica en perpendicular a la red. Todos están en un lado de la red, no se juega por encima de la red. Una posición está en la red y otra a una distancia a elegir, perpendicular a la red, más atrás en la pista. En una posición hay un jugador y en la otra hay dos, uno detrás del otro. El de delante de los dos tiene un balón. El primer contacto se juega con un toque de dedos al compañero de enfrente y el jugador corre tras su balón. Ahora el balón debe jugarse de ida y vuelta entre las posiciones al ritmo de 3 (colocación - ataque - defensa). Tras la acción de ataque y de defensa, sin embargo, el jugador correspondiente se queda donde está y solo corre tras su propio balón si tuvo el contacto de colocación.

Indicaciones:
Decir en voz alta los contactos del grupo de tres ayuda a mantener el ritmo.

Al principio también pueden hacerse los tres contactos con toque de dedos. Después el contacto de defensa puede hacerse con golpe de antebrazos y el contacto de ataque con un toque de dedos cada vez más fuerte. Con suficiente precisión del atacante y suficiente habilidad defensiva del defensor, se puede entonces golpear con suavidad. También aquí puede aumentarse luego la dureza del golpe.

Lo ideal son grupos de 3. Según el número, son posibles uno o varios grupos de cuatro. Con un grupo total de 5, también funciona un grupo de cinco.

Variaciones:
Correr solo después del ataque.
Correr solo después de la defensa.',null,'553913924'),
('7fe76916-0516-4274-980a-0fd33000e3bc','es','Jugar por el centro','Dos equipos pequeños juegan uno contra otro. En el centro del campo se coloca un rombo de 2x2 metros. Dentro de este rombo hay que pasar el balón a un niño antes de poder llegar a un remate. Tras una pérdida de balón, la tarea empieza de nuevo.
La dificultad global puede aumentarse fijando además un número mínimo de pases.
La dificultad se reduce si el rombo solo hay que atravesarlo con el juego.',null,'3447056295'),
('b6c1bad9-9579-4d22-a624-af22fc90affc','es','Rondo: básico','En un campo delimitado se juega 4c1. Cuando la persona del centro toca el balón, puede cambiarse con la persona que jugó el balón por última vez.
La dificultad puede aumentarse limitando los contactos con el balón por persona.',null,'3942760811'),
('5d922500-778b-4b5b-a41f-f606dde20eea','es','Power Play','Un equipo se coloca junto a la portería grande (defensores) y el segundo equipo (atacantes) se reparte en cinco posiciones entre las miniporterías. El primer equipo pone dos defensores y el segundo tres atacantes. El juego comienza con un primer pase desde fuera a uno de los atacantes. Después los atacantes deben llegar al remate. Si el portero retiene el balón o los defensores lo recuperan, ellos mismos pueden tirar a las miniporterías.
En cuanto un balón sale o entra en la portería, se juega directamente el siguiente balón desde fuera. En total se juegan cinco balones y después se reorganizan. Se juega con fuera de juego.',null,'3430033535'),
('9005e150-91fe-48c4-bbed-f1d9ac2b47fd','es','Carrera de relevos','El grupo se divide en equipos de 3. La distancia entre los conos es de 10 metros y cada equipo recibe un carril. A una orden, la primera persona de cada equipo corre alrededor del cono de enfrente y choca la mano con la siguiente persona a la vuelta.
Deben utilizarse formas de movimiento muy variadas.
P. ej.:
1.ª ronda sprint
2.ª ronda hacia atrás
3.ª ronda saltitos
4.ª ronda a gatas
5.ª ronda voltereta hacia delante
El objetivo es reproducir patrones de movimiento lo más variados posible.',null,'1876451790'),
('ab44ea8a-6310-4e52-8552-f7252fcd8968','es','Juego de colores','Una persona está en el cono de salida. El entrenador o la entrenadora dice cuatro colores seguidos y hay que recorrerlos en ese orden a máxima velocidad. Después de cada cono hay que tocar el cono de salida antes de ir al siguiente. La distancia es de unos 3-4 metros, tras la carga hay al menos 2 minutos de pausa. Cada persona debe hacer el ejercicio tres veces.',null,'2268931555'),
('9d6e24ea-cc6e-4bde-a520-ffcd48d7330e','es','Variación de pases','En tres campos delimitados hay un grupo en cada uno y se pasan el balón de ida y vuelta. En el primer campo solo se permite un contacto, en el segundo dos contactos obligatorios y en el tercero solo se juega con el pie débil. Estas manipulaciones pueden variarse a voluntad. Tras unos minutos los campos rotan.',null,'2442907311'),
('e72fcf5f-277f-4f0b-a354-9c2e7a32854c','es','Fútbol callejero','Montar tantos minicampos como sea posible y dejar jugar libremente en 1c1 y 2c2. Se puede jugar a miniporterías, rebounders y líneas de regate. Tras unos minutos se cambia.',null,'36095456'),
('b8ae15e7-67fc-4489-90e4-f8df03834992','es','Variación de pases + pase en profundidad','En tres campos delimitados hay un grupo en cada uno y se pasan el balón de ida y vuelta. En el primer campo solo se permite un contacto, en el segundo dos contactos obligatorios y en el tercero solo se juega con el pie débil. Estas manipulaciones pueden variarse a voluntad. Tras unos minutos los campos rotan.
Entre el campo uno y el campo tres debe pasarse al mismo tiempo un balón de ida y vuelta, sin molestar el juego del campo central.
Una forma sencilla de facilitarlo es aumentar el tamaño de los campos.',null,'4182186136'),
('7fb62790-7c8e-40bf-b36f-a8bc000e10bd','es','Carrera en profundidad con balón','Los dos jugadores se colocan uno frente al otro. Entre ambos hay cinco conos alineados. El niño atacante debe tocar uno de los conos con la mano y después correr en dirección contraria alrededor de los conos. El niño defensor debe tocar el mismo cono y después tiene que defender. Desde fuera se juega un pase profundo a la carrera y el niño atacante intenta un remate exitoso. La distancia entre la portería y la fila de conos debe ser de al menos 15 m. Los roles cambian tras cada ronda.',null,'249638177'),
('2275c976-600e-414b-b14d-76bff5b5d4ee','es','Doble área: centros','Dos equipos están en fila junto a las porterías; a izquierda y derecha, por fuera, hay otros jugadores de los equipos para lanzar centros. Con un movimiento de inicio por fuera, la primera persona entra en el área y recibe un centro. Tras el remate debe cambiar de inmediato. Por el otro lado llega un centro para una persona del otro equipo y esta vez el remate es en 1c1. Esto puede variarse hasta 5c5. Tras cuatro centros como máximo, se reorganizan.',null,'1815490176'),
('1f4c1877-1ecd-4351-838a-eb3a306e6ce5','es','Juego de tres colores','Hay tres equipos del mismo tamaño. Siempre juegan dos equipos (A + B) contra el tercero (C). El objetivo de los dos equipos con posesión es mantener el balón el mayor tiempo posible entre ellos. El equipo defensor intenta recuperar el balón. En cuanto el equipo C recupera el balón, pasa al centro el equipo que perdió el balón. Así cambian constantemente la composición de los dos equipos con posesión y de los defensores.',null,'1451136951'),
('923a37e9-08e8-4380-a22c-2e28005bf531','es','Juego por las bandas','Dos equipos pequeños juegan uno contra otro. En el borde del campo hay triángulos montados. Dentro de estos triángulos hay que pasar el balón a un niño antes de poder llegar a un remate. Tras una pérdida de balón, la tarea empieza de nuevo.
La dificultad global puede aumentarse fijando además un número mínimo de pases.
La dificultad se reduce si el triángulo solo hay que atravesarlo con el juego.',null,'1378965568'),
('cac005c6-222d-47ed-be58-ed74bc813f51','es','Rondo: variación','Se montan cuatro campos de rondo. En tres de los cuatro se juega normal; el cuarto campo es de descanso. En cuanto en uno de los campos activos se produce un error y un niño tendría que ir al centro, este corre al campo de descanso y se queda allí en el centro. Así hay un nuevo campo de descanso. Hacia allí corre el siguiente niño tras un error. De este modo hay un cambio constante entre los campos.',null,'1820346571'),
('79a9de45-87d9-4f09-96fc-687f988bf068','es','Familiarización con el balón','Cada niño tiene un balón en los pies y regatea dentro de una zona delimitada. Desde fuera pueden darse órdenes sobre el tipo de control del balón para más variedad.',null,'517391235'),
('b069d6fd-df00-4cdc-b0c1-e516e79a68dc','es','Correr tras el balón sin porteros','En cada extremo del campo hay dos miniporterías. En las líneas laterales se colocan conos a intervalos regulares con un balón encima de cada uno. Si un balón sale fuera o se tira desviado de la portería, debe ir a buscarlo la persona que lo tocó por última vez. Mientras tanto, el otro equipo puede seguir jugando con otro balón en superioridad numérica. Solo cuando el balón recuperado está en el cono vacío, ambos equipos vuelven a estar completos.',null,'630742069'),
('bea6ca37-a73a-472e-8d8b-7a5b7298401b','es','Juego con un portero','El campo tiene una portería con portero o portera en un lado y dos miniporterías en el otro lado del campo. Tras cada gol cambia el equipo con portero. Es decir, si el equipo A marca en una de las miniporterías, se sigue sin saque y vuelve a tener el balón. Sin embargo, ahora tiene que atacar la portería con portero o portera.',null,'2215043325'),
('89852b73-1479-48da-b4f5-6e138e8fed66','es','Tira y afloja','Dos equipos juegan uno contra otro. El entrenador juega un balón fácil (alternativamente un balón de ataque), que se disputa. Se puede jugar también por posiciones.

Hay un marcador común que empieza en 3. Un equipo cuenta hacia arriba y el otro hacia abajo. Si un equipo llega a 6 o el otro a 0, obtiene la oportunidad de un Big Point. Para ello ejecuta un saque. Si de ahí consigue un punto el equipo que saca, el equipo recibe un Big Point. En caso contrario no pasa nada y el juego vuelve a empezar en 3.

Tras cada saque se rota. El juego termina cuando un equipo ha alcanzado 5 Big Points.',null,'373236717'),
('2ce79707-9eb3-4749-a0df-4021fa9c9851','es','Juego de posición grande','Los equipos se colocan en una formación cercana al juego real. El equipo atacante, en superioridad numérica, intenta mantener el balón entre sus filas. El equipo defensor intenta recuperar el balón y llegar al remate. Tras una pérdida de balón hay que recuperarlo lo antes posible. También el equipo atacante puede tener una oportunidad de remate.',null,'1813904992'),
('ce8dd980-25d1-4352-8bff-9197f468cc23','es','Rugby','Hay dos zonas de marca. El equipo con el balón intenta llevarlo con pases hasta la zona de marca contraria. El equipo defensor intenta impedirlo. Se aplican los principios básicos del rugby: el balón solo puede pasarse hacia atrás con las manos y al contrario solo se le puede placar de espaldas a su propia zona de marca. Mediante el tamaño del campo puede manipularse mucho la intensidad. Un campo más grande significa mayores velocidades, más espacio y duelos más duros. Un campo pequeño aporta más duelos, pero menos dureza en el contacto.',null,'3121117387'),
('8e57031b-7d9d-4f56-86a3-645868d436c4','es','Sprint: base','Los jugadores se enfrentan por primera vez al entrenamiento de sprint lineal. Se trabajan la aceleración y los patrones de movimiento. Las distancias son de 15 m como máximo. ¡Un minuto de pausa por cada 10 m esprintados!
3x5 metros de aceleración
3x10 metros de sprint
2x15 metros de sprint
El ejercicio puede plantearse como competición 1c1.',null,'384031759'),
('8b10491b-a6dc-4c8c-9ff6-c8dc79f1128b','es','Cuadrado de pases','Para cada dos jugadores se monta un cuadrado de 1x1 metro. Los jugadores se pasan el balón en línea recta a través de dos lados del cuadrado. La persona que recibe el balón se lo lleva entonces a la izquierda o a la derecha para que el siguiente pase pueda jugarse por otro pasillo.
La complejidad se controla fácilmente con el número de contactos con el balón. Cuando el juego de pases fluye, se puede pasar a una competición e intentar engañar a la otra persona.',null,'1584416323'),
('64480267-1b1e-448e-bf4d-90a70d4cacf5','es','Arrancar y parar','Los jugadores salen uno tras otro con una aceleración máxima hasta el primer cono y deben parar ante él para tocarlo. Después sigue un cambio de dirección alrededor de la pica y una nueva aceleración hasta el siguiente cono. Repetir esta secuencia cuatro veces. La distancia de la aceleración es de 5 metros, con al menos 1 minuto de pausa tras cada recorrido.
El ejercicio debe hacerse 3-4 veces.',null,'535091654'),
('ea74cde0-11b7-40bd-a27d-41f389a2931b','es','Juego de posición pequeño','El equipo en superioridad se coloca en el campo en una formación cercana al juego y trata de mantener el balón entre sus filas. El equipo en inferioridad intenta recuperar el balón y encontrar un remate rápido. Tras una pérdida de balón hay que recuperarlo lo antes posible.',null,'3347230571'),
('275d86b0-4b2e-48d2-bfe8-467b57a918dc','es','Canal de pases','El campo se divide en dos mitades. En el centro hay una franja de 2 metros de ancho. El equipo atacante se reparte por igual en ambas mitades y el equipo defensor se coloca en la franja. El equipo atacante intenta pasar el balón por el centro al otro lado mientras los defensores quieren impedirlo. A intervalos regulares los equipos cambian.',null,'309269966'),
('9b2ecc33-59a3-4322-9c4b-1b1cd6e5176e','es','Duelos: pillar','Los jugadores se dividen en una proporción de 4/1. Los 4 jugadores tienen un balón y regatean en un espacio determinado. La persona sin balón intenta conseguir un balón mediante duelos. Si lo logra, la persona que perdió el balón se convierte en el nuevo perseguidor. El juego se puede escalar sin problema en proporción 4/1 o 3/1.',null,'3800365255'),
('0317f4df-5feb-4743-b294-a7749316dd14','es','Tenis-fútbol','Delimitar campos con conos y colocar en el centro una barrera hecha de conos altos, una red o dos picas con una cuerda entre ellas. Se juega 1c1 o 2c2. El balón debe jugarse a la otra mitad como tiro de volea tras bote. El balón puede botar una vez en el suelo y se tienen tres contactos para devolverlo.
Regresión sencilla del ejercicio: aumentar los botes.',null,'9120331'),
('29256485-0fb0-46fa-886c-8a2c4a1f8a52','es','Pillar sin balón','Los jugadores se colocan frente a frente junto a los conos. El lado atacante debe pasar por las dos puertas de conos del mismo lado sin que lo toque el lado defensor. El lado defensor debe pasar por la puerta de conos en diagonal y después defender la puerta de conos libre. Las puertas de conos están separadas unos 10 m.',null,'3741258872'),
('7ac86327-7851-491c-a757-b55777b771c4','es','Doble área','Juego en un campo del doble de tamaño que el área. Tras cada gol se cambia al equipo que lo ha encajado.',null,'675238139'),
('c9f40379-9dcb-4997-8053-0fabf40b9ec8','es','2 contra 2 y 1 contra 1','Montaje: dos campos (aprox. 25 x 20 m), el campo 2 con línea central y miniporterías (4 jugadores), el campo 3 con portería (14 jugadores por turnos).

Desarrollo del campo 2 (1 contra 1): El primer jugador regatea hacia el campo, hace una finta y remata antes de la línea central a una de las miniporterías. Después hace una voltereta hacia delante (o se sienta un momento en el suelo y se levanta) antes de ser defensor frente al siguiente jugador. Este sale al mismo tiempo que el remate de su predecesor. Los goles solo cuentan tras superar la línea central regateando. Si el defensor gana el balón, contraataca a las miniporterías contrarias.

Desarrollo 2 contra 2 con reloj de tiro: El entrenador pasa a la pareja de atacantes, que sale de inmediato con el balón y debe rematar en 10 segundos (no contar cada segundo en voz alta). Si los defensores recuperan el balón, contraatacan a la portería contraria. Como máximo un momento de transición.',null,'267137865'),
('f55eadcf-5cd9-490c-b945-818b424832c4','es','Habilidad con el balón con técnica de carrera','Montaje: un campo híbrido. Cuatro equipos de 5 jugadores cada uno, cada equipo tiene 2 balones.

Desarrollo: Un balón se pasa con el pie dentro del equipo y el otro se lanza con la mano. Tras su pase, quien ha pasado rodea uno de los conos exteriores e incluye ejercicios de técnica de carrera (talones al glúteo, rodillas arriba, pasos laterales, pasos cruzados …). Si un balón sale del campo, todos hacen un ejercicio de estabilización indicado.

Variantes: Fijar restricciones de contactos. Todos los balones están en el suelo; a una orden, un equipo se convierte en «cazadores de balones» e intenta pasar a la portería lo más rápido posible todos los balones rivales; quien haya perdido los dos balones apoya a los cazadores.',null,'3040084707'),
('6bcc088a-ac63-4d1a-80bd-797986a6192b','es','Fintas y cortes en el triángulo','Montaje: Marcar siete triángulos (aprox. 15 x 4 m) con los conos A, B, C; en el cono A se colocan 2 jugadores con balón en cada uno.

Desarrollo: Un jugador «arrastra» el balón de un lado a otro parado en el cono A, alternando el interior del pie derecho, la suela derecha, el interior del pie izquierdo y la suela izquierda. El otro regatea de A a B, hace una finta y sigue regateando hasta C. Allí corta el balón y regatea de vuelta a B, vuelve a hacer una finta y regatea hasta A. Cambio de tarea tras 45 segundos.

Variante: El jugador en A utiliza el empeine exterior en lugar del interior.

Coaching: Alternar el pie de regate. Tras la finta incluir un cambio de ritmo. Dejar que varíen ellos mismos la finta y el movimiento de corte, lo que fomenta la creatividad. El segundo jugador no espera, sino que entrena el manejo del balón.

Fuente: según la filosofía de entrenamiento de Alemania (DFB, 2024), p. 60. Descripción y croquis propios.',null,'3796896325'),
('b63a19ba-a826-4ccc-b6b6-ff8004422c86','es','Juego de pillar «Tiburón blanco»','Montaje: Dos campos (aprox. 20 x 16 m) uno junto al otro con una franja de «mar profundo» en medio. 2 niños son «tiburones blancos» (perseguidores) en el mar profundo, todos los demás son peces y empiezan en el «mar poco profundo» (campo 1).

Desarrollo: Los peces intentan pasar por el mar profundo, esquivando a los tiburones, al otro campo. Quien sea atrapado también se convierte en tiburón. Si los tiburones están en superioridad, el juego empieza con 2 nuevos perseguidores.

Variantes: Cada niño tiene un balón y regatea esquivando a los tiburones. Los peces dejan sus «huevos» (balones) al final del campo.',null,'1221973302'),
('19dc60de-d8ae-4c79-bafe-da6df7c1e2c3','es','Robo de balones','Montaje: Un campo (aprox. 20 x 16 m). Dos equipos de 6 niños cada uno están en las líneas laterales opuestas («barcos piratas»). Detrás de cada línea lateral hay 8 balones (o petos/conos) como «tesoros piratas».

Desarrollo: A una orden, los niños corren por el «agua» hasta el barco enemigo, cogen allí un tesoro y lo regatean de vuelta a su propio barco. ¿Qué equipo tiene más balones en su lado después de un minuto?',null,'2019258847'),
('29130546-a9a3-49cb-9486-3714bbe8186c','es','Elegir lado','Los jugadores se colocan en la posición inicial uno frente a otro a unos 12 metros. Las personas de un lado tienen el balón y lo pasan en línea recta a la primera persona del otro grupo. En el centro entre los grupos hay puertas de conos a izquierda y derecha. La persona con balón quiere regatear a través de una de ellas. La primera persona intenta defender. En cuanto la persona con balón ha regateado a través de una de las dos puertas de conos, puede empezar la siguiente ronda.',null,'2631870687'),
('f3ef565d-cf88-4eb2-a919-93d320cd4f16','es','Cazatesoros (juego de pillar con balón)','Montaje: Un campo de aprox. 25 x 20 m. 15 niños tienen un balón de fútbol en los pies, 3 son «cazatesoros» y sostienen en la mano un balón de otro tipo (no de fútbol).

Desarrollo: Los cazatesoros intentan derribar con sus balones los balones de los demás niños (los «tesoros»). Los demás regatean por el campo y protegen su tesoro. Si un cazatesoros acierta un balón, el niño afectado también se convierte en cazatesoros. Los últimos 3 niños con tesoro han ganado. Se juega hasta que todos hayan sido cazatesoros una vez.',null,'1954596186'),
('e005f340-9b09-4320-95d0-d25f2d835ea4','es','Juego del hexágono con derecho de giro (dos campos)','Montaje: Dos campos híbridos, de aprox. 33 m de profundidad cada uno (doble área) y 25 m de ancho, cada uno con una portería juvenil y 2 miniporterías, balones entre las miniporterías.

Campo 1: Desplazar los conos de las esquinas hacia dentro para formar un hexágono. 4 contra 4 en el campo más 2 pasadores cada uno en diagonal y en profundidad (2 contactos). Los goles cuentan una vez y doble tras un centro desde fuera.

Campo 2: 3 + portero contra 3 con derecho de ataque rotatorio. Los atacantes salen del depósito de balones entre las miniporterías e intentan rematar a la portería con portero. Si los defensores recuperan el balón, contraatacan a las miniporterías y, si lo logran, giran el derecho de ataque.

Organización: Tras 6 minutos cada vez, cambio de campos (cambian 3 jugadores por equipo), 4 rondas para que todos hayan jugado en ambos campos.',null,'1460176138'),
('f3866707-af9d-4ed1-b393-50a0cc81285a','fr','Transition 1c1 jusqu''à 3c3','Sur un terrain réduit, deux équipes se placent chacune près d''un but. L''équipe 1 joue d''abord une passe de l''autre côté et un 1c1 se joue vers les buts. Dès qu''un joueur marque, un deuxième joueur de l''autre équipe s''ajoute et peut contre-attaquer. Si ces deux joueurs marquent ensuite dans le but adverse, un joueur de la première équipe complète en 2c2 et l''on attaque à nouveau. Cela continue jusqu''à un 3c3.',null,'4190870682'),
('1a3ceb79-1ce8-423a-a805-bfebd983091f','fr','Ballon chaos','Deux équipes jouent l''une contre l''autre. Chaque équipe a son propre ballon, mis en jeu derrière la ligne de fond. Selon la taille de l''équipe, le serveur ou la serveuse entre ensuite sur le terrain ou non.

Les deux équipes essaient de renvoyer leur ballon dans le camp adverse en trois touches de volley-ball au maximum. Toutes les techniques de volley-ball sont autorisées, tant qu''on ne saute pas.

Si une équipe fait une faute avec son ballon, l''autre ballon doit continuer à être joué. Pendant ce temps, le premier ballon peut être remis en jeu. Si les deux équipes font une faute en même temps, on continue aussi à jouer.

Un point ne compte que lorsque les deux ballons ne sont plus en jeu et qu''une équipe a gagné les deux échanges. Tant qu''au moins un ballon est en jeu, on continue.

Après chaque point, les deux équipes tournent d''une position dans le sens des aiguilles d''une montre, comme au volley-ball. On joue jusqu''à ce qu''une équipe atteigne 15 points.',null,'1938647052'),
('1f013e01-2687-4e29-818a-2897d63be1a0','fr','Deux touches','Deux joueurs se passent des balles courtes en l''air à une distance de deux à trois mètres. Après chaque passe, le ballon peut rebondir une fois au sol.',null,'2936129712'),
('e6edd7ef-f10b-47ae-a372-69d7d6cceadd','fr','Tournoi du roi / Ligue des champions','On installe au moins deux terrains (cela fonctionne aussi avec plus de terrains). On joue plusieurs tours et, après chaque tour, l''équipe gagnante monte d''un terrain et l''équipe perdante descend d''un terrain. À la fin, l''équipe qui gagne sur le terrain le plus haut après le dernier tour l''emporte.
On joue en format terrain réduit avec des équipes de 3 à 6 joueurs.',null,'597754413'),
('eb9e5e8c-fecb-4b8f-bf65-0022623a8f03','fr','Sprint : courses en courbe, base','Contrairement aux sprints purement linéaires, un changement de direction, plus proche du jeu, est ici intégré. Il faut le parcourir à vitesse maximale.
Pour s''échauffer, il faut d''abord faire des changements de direction doux, puis de plus en plus serrés. Pour 10 mètres de distance de sprint, prévoir une minute de pause.',null,'2377859693'),
('05b13b80-92a8-4653-87aa-b1d8d8a0ea4c','fr','Endurance de base','On court des tours autour du terrain, et chaque côté a des tâches précises. L''objectif est de reproduire, avec une intensité relativement faible, le comportement de course irrégulier d''un match de football tout en développant l''endurance de base. Ce type de charge convient quand des joueurs reviennent après une longue blessure et ne peuvent pas encore participer à l''entraînement collectif. On court tout l''exercice ; entre les plots jaunes, il y a deux accélérations et le dernier tronçon après les piquets peut se faire en marchant.',null,'2009530533'),
('b93fa1ed-c828-4132-af65-47d6f2195d83','fr','Protéger le ballon','Chaque enfant a un ballon dans les pieds dans un terrain délimité. Pour quatre enfants avec ballon, il y a un enfant sans ballon (le chasseur). Les enfants sans ballon essaient de récupérer un ballon, et l''enfant qui l''a perdu devient alors le nouveau chasseur. Un enfant qui vient de gagner le ballon ne peut pas être attaqué immédiatement. La taille du terrain peut être adaptée avec souplesse au nombre d''enfants.',null,'402007131'),
('d0fef651-0667-47de-9456-d540ac5ec893','fr','Tournoi','On organise un mini-tournoi sur trois terrains réduits avec différents buts. Il y a des mini-buts avec zone de tir, des buts en piquets à travers lesquels il faut dribbler pour marquer des points, et des buts juniors normaux pour le jeu libre.',null,'3994032939'),
('c1cdb233-696d-4f1c-a230-aac0f263a788','fr','Grand match 11 contre 11','Un grand match réglementaire sur tout le terrain.',null,'944069680'),
('279cd21a-1626-49b1-baf5-a4050091e081','fr','Échauffement au rythme de 3','Un groupe de trois s''entraîne perpendiculairement au filet. Tous sont du même côté du filet, on ne joue pas par-dessus. Une position est au filet et une autre à une distance au choix, perpendiculairement au filet, plus loin dans le terrain. À une position se trouve un joueur et à l''autre deux, l''un derrière l''autre. Celui de devant, parmi les deux, a un ballon. La première touche se joue en touche de passe haute vers le partenaire en face et le joueur court derrière son ballon. Ensuite, le ballon doit être joué en va-et-vient entre les positions au rythme de 3 (passe - attaque - défense). Après l''attaque et la défense, le joueur concerné reste toutefois sur place et ne court derrière son propre ballon que s''il a fait la touche de passe.

Consignes :
Annoncer à voix haute les touches du groupe de trois aide à garder le rythme.

Au début, les trois touches peuvent aussi se faire en passe haute. Ensuite, la touche de défense peut se faire en manchette et la touche d''attaque en passe haute de plus en plus forte. Avec assez de précision de l''attaquant et assez d''habileté du défenseur, on peut alors frapper doucement. Là aussi, on peut ensuite augmenter la force de la frappe.

L''idéal est de former des groupes de 3. Selon l''effectif, un ou plusieurs groupes de quatre sont possibles. Avec un groupe total de 5, un groupe de cinq fonctionne aussi.

Variantes :
Ne courir qu''après l''attaque.
Ne courir qu''après la défense.',null,'553913924'),
('7fe76916-0516-4274-980a-0fd33000e3bc','fr','Jouer par l''axe','Deux petites équipes jouent l''une contre l''autre. Au milieu du terrain, on place un losange de 2x2 mètres. Dans ce losange, il faut passer le ballon à un enfant avant de pouvoir arriver à la finition. Après une perte de balle, la tâche recommence.
La difficulté globale peut être augmentée en fixant en plus un nombre minimal de passes.
La difficulté diminue s''il suffit de traverser le losange avec le jeu.',null,'3447056295'),
('b6c1bad9-9579-4d22-a624-af22fc90affc','fr','Rondo : base','Dans un terrain délimité, on joue 4c1. Quand la personne au centre touche le ballon, elle peut échanger sa place avec la personne qui a joué le ballon en dernier.
La difficulté peut être augmentée en limitant les touches de balle par personne.',null,'3942760811'),
('5d922500-778b-4b5b-a41f-f606dde20eea','fr','Power Play','Une équipe se place près du grand but (défenseurs) et la deuxième équipe (attaquants) se répartit en cinq positions entre les mini-buts. La première équipe aligne deux défenseurs et la deuxième trois attaquants. Le jeu commence par une première passe de l''extérieur vers l''un des attaquants. Ensuite, les attaquants doivent arriver à la finition. Si le gardien retient le ballon ou si les défenseurs le récupèrent, ils peuvent eux-mêmes tirer vers les mini-buts.
Dès qu''un ballon sort ou entre dans le but, le ballon suivant est joué directement de l''extérieur. Cinq ballons sont joués au total, puis on réorganise. On joue avec hors-jeu.',null,'3430033535'),
('9005e150-91fe-48c4-bbed-f1d9ac2b47fd','fr','Course de relais','Le groupe est réparti en équipes de 3. La distance entre les plots est de 10 mètres et chaque équipe reçoit un couloir. À un signal, la première personne de chaque équipe court autour du plot en face et tape dans la main de la personne suivante au retour.
Il faut utiliser des formes de déplacement très variées.
Par ex. :
1er tour sprint
2e tour en marche arrière
3e tour petits sauts
4e tour à quatre pattes
5e tour roulade avant
L''objectif est de reproduire des schémas de mouvement aussi variés que possible.',null,'1876451790'),
('ab44ea8a-6310-4e52-8552-f7252fcd8968','fr','Jeu des couleurs','Une personne se tient au plot de départ. L''entraîneur ou l''entraîneuse annonce quatre couleurs de suite et il faut les parcourir dans cet ordre à vitesse maximale. Après chaque plot, il faut toucher le plot de départ avant de passer au suivant. La distance est d''environ 3 à 4 mètres, après l''effort il y a au moins 2 minutes de pause. Chaque personne doit faire l''exercice trois fois.',null,'2268931555'),
('9d6e24ea-cc6e-4bde-a520-ffcd48d7330e','fr','Variation de passes','Sur trois terrains délimités, il y a un groupe dans chacun et l''on se passe le ballon en va-et-vient. Sur le premier terrain, une seule touche est autorisée, sur le deuxième deux touches obligatoires et sur le troisième on ne joue qu''avec le mauvais pied. Ces contraintes peuvent être variées à volonté. Au bout de quelques minutes, les terrains tournent.',null,'2442907311'),
('e72fcf5f-277f-4f0b-a354-9c2e7a32854c','fr','Football de rue','Installer autant de mini-terrains que possible et laisser jouer librement en 1c1 et 2c2. On peut jouer sur mini-buts, murs de rebond et lignes de dribble. Au bout de quelques minutes, on change.',null,'36095456'),
('b8ae15e7-67fc-4489-90e4-f8df03834992','fr','Variation de passes + passe en profondeur','Sur trois terrains délimités, il y a un groupe dans chacun et l''on se passe le ballon en va-et-vient. Sur le premier terrain, une seule touche est autorisée, sur le deuxième deux touches obligatoires et sur le troisième on ne joue qu''avec le mauvais pied. Ces contraintes peuvent être variées à volonté. Au bout de quelques minutes, les terrains tournent.
Entre le terrain un et le terrain trois, un ballon doit être passé en va-et-vient en même temps, sans gêner le jeu du terrain central.
Une manière simple de faciliter l''exercice est d''agrandir les terrains.',null,'4182186136'),
('7fb62790-7c8e-40bf-b36f-a8bc000e10bd','fr','Course en profondeur avec ballon','Les deux joueurs se placent face à face. Entre eux, cinq plots sont alignés. L''enfant attaquant doit toucher un des plots avec la main puis courir dans le sens inverse autour des plots. L''enfant défenseur doit toucher le même plot puis doit défendre. De l''extérieur, une passe en profondeur est jouée dans la course et l''enfant attaquant tente une finition réussie. La distance entre le but et la ligne de plots doit être d''au moins 15 m. Les rôles changent après chaque tour.',null,'249638177'),
('2275c976-600e-414b-b14d-76bff5b5d4ee','fr','Double surface : centres','Deux équipes sont en file près des buts ; à gauche et à droite, à l''extérieur, d''autres joueurs des équipes sont là pour centrer. Avec un mouvement de départ par l''extérieur, la première personne entre dans la surface et reçoit un centre. Après la finition, elle doit changer immédiatement. De l''autre côté arrive un centre pour une personne de l''autre équipe et cette fois la finition se fait en 1c1. On peut varier jusqu''à 5c5. Après quatre centres au maximum, on réorganise.',null,'1815490176'),
('1f4c1877-1ecd-4351-838a-eb3a306e6ce5','fr','Jeu à trois couleurs','Il y a trois équipes de même taille. Deux équipes (A + B) jouent toujours contre la troisième (C). L''objectif des deux équipes en possession est de garder le ballon le plus longtemps possible entre elles. L''équipe qui défend essaie de récupérer le ballon. Dès que l''équipe C récupère le ballon, l''équipe qui l''a perdu passe au milieu. Ainsi, la composition des deux équipes en possession et des défenseurs change en permanence.',null,'1451136951'),
('923a37e9-08e8-4380-a22c-2e28005bf531','fr','Jeu par les côtés','Deux petites équipes jouent l''une contre l''autre. Sur le bord du terrain, des triangles sont installés. Dans ces triangles, il faut passer le ballon à un enfant avant de pouvoir arriver à la finition. Après une perte de balle, la tâche recommence.
La difficulté globale peut être augmentée en fixant en plus un nombre minimal de passes.
La difficulté diminue s''il suffit de traverser le triangle avec le jeu.',null,'1378965568'),
('cac005c6-222d-47ed-be58-ed74bc813f51','fr','Rondo : variation','On installe quatre terrains de rondo. Sur trois des quatre, on joue normalement ; le quatrième terrain est un terrain de repos. Dès qu''une erreur se produit sur l''un des terrains actifs et qu''un enfant devrait aller au centre, il court vers le terrain de repos et reste au centre de celui-ci. Il y a ainsi un nouveau terrain de repos. L''enfant suivant y court après une erreur. On change ainsi en permanence de terrain.',null,'1820346571'),
('79a9de45-87d9-4f09-96fc-687f988bf068','fr','Familiarisation avec le ballon','Chaque enfant a un ballon dans les pieds et dribble dans une zone délimitée. De l''extérieur, on peut donner des consignes sur le type de contrôle de balle pour plus de variété.',null,'517391235'),
('b069d6fd-df00-4cdc-b0c1-e516e79a68dc','fr','Courir après le ballon sans gardiens','À chaque extrémité du terrain, il y a deux mini-buts. Sur les lignes de touche, des plots sont placés à intervalles réguliers avec un ballon posé dessus. Si un ballon sort ou est tiré à côté du but, la personne qui l''a touché en dernier doit aller le chercher. Pendant ce temps, l''autre équipe peut continuer à jouer avec un autre ballon en supériorité numérique. Ce n''est que lorsque le ballon récupéré est sur le plot vide que les deux équipes sont de nouveau au complet.',null,'630742069'),
('bea6ca37-a73a-472e-8d8b-7a5b7298401b','fr','Jeu avec un gardien','Le terrain a d''un côté un but avec gardien ou gardienne et de l''autre côté du terrain deux mini-buts. Après chaque but, l''équipe avec gardien change. Autrement dit, si l''équipe A marque dans l''un des mini-buts, on continue sans coup d''envoi et elle a de nouveau le ballon. Mais elle doit maintenant attaquer le but avec gardien ou gardienne.',null,'2215043325'),
('89852b73-1479-48da-b4f5-6e138e8fed66','fr','Tir à la corde','Deux équipes jouent l''une contre l''autre. L''entraîneur joue un ballon facile (ou, en alternative, un ballon d''attaque), qui est disputé. On peut aussi jouer par postes.

Il y a un score commun qui démarre à 3. Une équipe compte vers le haut et l''autre vers le bas. Si une équipe atteint 6 ou l''autre 0, elle obtient la chance d''un Big Point. Pour cela, elle effectue un service. Si l''équipe qui sert y gagne un point, elle reçoit un Big Point. Sinon, il ne se passe rien et le jeu redémarre à 3.

Après chaque service, on tourne. Le jeu se termine quand une équipe a atteint 5 Big Points.',null,'373236717'),
('2ce79707-9eb3-4749-a0df-4021fa9c9851','fr','Grand jeu de position','Les équipes se placent dans une formation proche du jeu réel. L''équipe qui attaque, en supériorité numérique, essaie de garder le ballon dans ses rangs. L''équipe qui défend essaie de récupérer le ballon et d''arriver à la finition. Après une perte de balle, il faut le récupérer le plus vite possible. L''équipe qui attaque peut aussi avoir une occasion de finition.',null,'1813904992'),
('ce8dd980-25d1-4352-8bff-9197f468cc23','fr','Rugby','Il y a deux zones d''en-but. L''équipe avec le ballon essaie de l''amener par des passes jusqu''à l''en-but adverse. L''équipe qui défend essaie de l''en empêcher. Les principes de base du rugby s''appliquent : le ballon ne peut être passé qu''en arrière avec les mains et l''adversaire ne peut être plaqué que dos à son propre en-but. La taille du terrain permet de beaucoup moduler l''intensité. Un terrain plus grand signifie des vitesses plus élevées, plus d''espace et des duels plus durs. Un petit terrain apporte plus de duels, mais moins de dureté dans le contact.',null,'3121117387'),
('8e57031b-7d9d-4f56-86a3-645868d436c4','fr','Sprint : base','Les joueurs sont confrontés pour la première fois à l''entraînement de sprint linéaire. On travaille l''accélération et les schémas de mouvement. Les distances vont jusqu''à 15 m au maximum. Une minute de pause pour 10 m sprintés !
3x5 mètres d''accélération
3x10 mètres de sprint
2x15 mètres de sprint
L''exercice peut être organisé en compétition 1c1.',null,'384031759'),
('8b10491b-a6dc-4c8c-9ff6-c8dc79f1128b','fr','Carré de passes','Pour deux joueurs, on installe un carré de 1x1 mètre. Les joueurs se passent le ballon en ligne droite à travers deux côtés du carré. La personne qui reçoit le ballon l''emmène ensuite à gauche ou à droite pour que la passe suivante puisse se jouer par un autre couloir.
La complexité se règle facilement avec le nombre de touches de balle. Quand le jeu de passes est fluide, on peut passer à une compétition et essayer de tromper l''autre personne.',null,'1584416323'),
('64480267-1b1e-448e-bf4d-90a70d4cacf5','fr','Démarrer et s''arrêter','Les joueurs partent l''un après l''autre en accélération maximale jusqu''au premier plot et doivent s''arrêter devant pour le toucher. Suivent un changement de direction autour du piquet et une nouvelle accélération jusqu''au plot suivant. Répéter cette séquence quatre fois. La distance d''accélération est de 5 mètres, avec au moins 1 minute de pause après chaque parcours.
L''exercice doit être fait 3 à 4 fois.',null,'535091654'),
('ea74cde0-11b7-40bd-a27d-41f389a2931b','fr','Petit jeu de position','L''équipe en supériorité se place sur le terrain dans une formation proche du jeu et essaie de garder le ballon dans ses rangs. L''équipe en infériorité essaie de récupérer le ballon et de trouver une finition rapide. Après une perte de balle, il faut le récupérer le plus vite possible.',null,'3347230571'),
('275d86b0-4b2e-48d2-bfe8-467b57a918dc','fr','Couloir de passes','Le terrain est divisé en deux moitiés. Au milieu se trouve une bande de 2 mètres de large. L''équipe attaquante se répartit à égalité dans les deux moitiés et l''équipe défendante se place dans la bande. L''équipe attaquante essaie de passer le ballon par le milieu de l''autre côté pendant que les défenseurs veulent l''en empêcher. À intervalles réguliers, les équipes changent.',null,'309269966'),
('9b2ecc33-59a3-4322-9c4b-1b1cd6e5176e','fr','Duels : jeu du chat','Les joueurs sont répartis dans un rapport de 4/1. Les 4 joueurs ont un ballon et dribblent dans un espace défini. La personne sans ballon essaie d''obtenir un ballon par des duels. Si elle y parvient, la personne qui a perdu le ballon devient le nouveau chasseur. Le jeu peut facilement être adapté en rapport 4/1 ou 3/1.',null,'3800365255'),
('0317f4df-5feb-4743-b294-a7749316dd14','fr','Tennis-football','Délimiter des terrains avec des plots et placer au milieu une barrière faite de hauts plots, un filet ou deux piquets avec une corde entre eux. On joue en 1c1 ou 2c2. Le ballon doit être renvoyé dans l''autre moitié par une volée après rebond. Le ballon peut rebondir une fois au sol et l''on a trois touches pour le renvoyer.
Régression simple de l''exercice : augmenter les rebonds.',null,'9120331'),
('29256485-0fb0-46fa-886c-8a2c4a1f8a52','fr','Jeu du chat sans ballon','Les joueurs se placent face à face près des plots. Le côté attaquant doit passer par les deux portes de plots du même côté sans être touché par le côté défenseur. Le côté défenseur doit passer en diagonale par la porte de plots puis défendre la porte de plots libre. Les portes de plots sont distantes d''environ 10 m.',null,'3741258872'),
('7ac86327-7851-491c-a757-b55777b771c4','fr','Double surface','Jeu sur un terrain deux fois plus grand que la surface. Après chaque but, on remplace l''équipe qui l''a encaissé.',null,'675238139'),
('c9f40379-9dcb-4997-8053-0fabf40b9ec8','fr','2 contre 2 et 1 contre 1','Installation : deux terrains (env. 25 x 20 m), le terrain 2 avec ligne médiane et mini-buts (4 joueurs), le terrain 3 avec but (14 joueurs en alternance).

Déroulement du terrain 2 (1 contre 1) : Le premier joueur dribble vers le terrain, fait un feinte et tire avant la ligne médiane vers l''un des mini-buts. Ensuite il fait une roulade avant (ou s''assoit brièvement au sol et se relève) avant d''être défenseur face au joueur suivant. Celui-ci part en même temps que la finition de son prédécesseur. Les buts ne comptent qu''après avoir franchi la ligne médiane en dribblant. Si le défenseur gagne le ballon, il contre-attaque vers les mini-buts adverses.

Déroulement 2 contre 2 avec chronomètre de tir : L''entraîneur passe au duo d''attaquants, qui part immédiatement avec le ballon et doit conclure en 10 secondes (ne pas compter chaque seconde à voix haute). Si les défenseurs récupèrent le ballon, ils contre-attaquent vers le but adverse. Au maximum un temps de transition.',null,'267137865'),
('f55eadcf-5cd9-490c-b945-818b424832c4','fr','Habileté avec le ballon avec technique de course','Installation : un terrain hybride. Quatre équipes de 5 joueurs chacune, chaque équipe a 2 ballons.

Déroulement : Un ballon est passé au pied dans l''équipe et l''autre est lancé à la main. Après sa passe, le passeur contourne l''un des plots extérieurs et intègre des exercices de technique de course (talons-fesses, genoux hauts, pas chassés, pas croisés …). Si un ballon sort du terrain, tout le monde fait un exercice de stabilisation annoncé.

Variantes : Fixer des limites de touches. Tous les ballons sont au sol ; à un signal, une équipe devient « chasseur de ballons » et essaie de passer le plus vite possible tous les ballons adverses dans le but ; qui a perdu les deux ballons soutient les chasseurs.',null,'3040084707'),
('6bcc088a-ac63-4d1a-80bd-797986a6192b','fr','Feintes et coupés dans le triangle','Installation : Marquer sept triangles (env. 15 x 4 m) avec les plots A, B, C ; au plot A se placent 2 joueurs avec un ballon chacun.

Déroulement : Un joueur « traîne » le ballon d''un côté à l''autre en restant au plot A, en alternant intérieur du pied droit, semelle droite, intérieur du pied gauche et semelle gauche. L''autre dribble de A à B, fait une feinte et continue à dribbler jusqu''à C. Là, il coupe le ballon et dribble en retour jusqu''à B, refait une feinte et dribble jusqu''à A. Changement de tâche après 45 secondes.

Variante : Le joueur en A utilise le coup de pied extérieur au lieu de l''intérieur.

Coaching : Alterner le pied de dribble. Après la feinte, intégrer un changement de rythme. Laisser eux-mêmes varier la feinte et le mouvement de coupé, ce qui favorise la créativité. Le deuxième joueur n''attend pas, il travaille sa maîtrise du ballon.

Source : d''après la philosophie d''entraînement de l''Allemagne (DFB, 2024), p. 60. Description et croquis personnels.',null,'3796896325'),
('b63a19ba-a826-4ccc-b6b6-ff8004422c86','fr','Jeu du chat « Requin blanc »','Installation : Deux terrains (env. 20 x 16 m) côte à côte avec une bande de « haute mer » au milieu. 2 enfants sont des « requins blancs » (chasseurs) en haute mer, tous les autres sont des poissons et commencent dans la « mer peu profonde » (terrain 1).

Déroulement : Les poissons essaient de traverser la haute mer, en esquivant les requins, vers l''autre terrain. Celui qui est attrapé devient lui aussi requin. Si les requins sont en supériorité, le jeu recommence avec 2 nouveaux chasseurs.

Variantes : Chaque enfant a un ballon et dribble en esquivant les requins. Les poissons déposent leurs « œufs » (ballons) en bout de terrain.',null,'1221973302'),
('19dc60de-d8ae-4c79-bafe-da6df7c1e2c3','fr','Vol de ballons','Installation : Un terrain (env. 20 x 16 m). Deux équipes de 6 enfants chacune sont sur les lignes de touche opposées (« bateaux pirates »). Derrière chaque ligne de touche se trouvent 8 ballons (ou chasubles/plots) comme « trésors de pirates ».

Déroulement : À un signal, les enfants courent à travers l''« eau » jusqu''au bateau ennemi, y prennent un trésor et le dribblent jusqu''à leur propre bateau. Quelle équipe a le plus de ballons de son côté après une minute ?',null,'2019258847'),
('29130546-a9a3-49cb-9486-3714bbe8186c','fr','Choisir son côté','Les joueurs se placent en position de départ face à face à environ 12 mètres. Les personnes d''un côté ont le ballon et le passent en ligne droite à la première personne de l''autre groupe. Au milieu entre les groupes, il y a des portes de plots à gauche et à droite. La personne avec le ballon veut dribbler à travers l''une d''elles. La première personne essaie de défendre. Dès que la personne avec le ballon a dribblé à travers l''une des deux portes de plots, le tour suivant peut commencer.',null,'2631870687'),
('f3ef565d-cf88-4eb2-a919-93d320cd4f16','fr','Chasseurs de trésors (jeu du chat avec ballon)','Installation : Un terrain d''env. 25 x 20 m. 15 enfants ont un ballon de football dans les pieds, 3 sont des « chasseurs de trésors » et tiennent à la main un ballon d''un autre type (pas de football).

Déroulement : Les chasseurs de trésors essaient de faire tomber avec leurs ballons les ballons des autres enfants (les « trésors »). Les autres dribblent sur le terrain et protègent leur trésor. Si un chasseur de trésors touche un ballon, l''enfant concerné devient lui aussi chasseur de trésors. Les 3 derniers enfants avec un trésor ont gagné. On joue jusqu''à ce que chacun ait été chasseur de trésors une fois.',null,'1954596186'),
('e005f340-9b09-4320-95d0-d25f2d835ea4','fr','Jeu de l''hexagone avec droit de rotation (deux terrains)','Installation : Deux terrains hybrides, d''env. 33 m de profondeur chacun (double surface) et 25 m de large, chacun avec un but junior et 2 mini-buts, ballons entre les mini-buts.

Terrain 1 : Décaler les plots des coins vers l''intérieur pour former un hexagone. 4 contre 4 sur le terrain plus 2 passeurs chacun en diagonale et en profondeur (2 touches). Les buts comptent une fois et double après un centre de l''extérieur.

Terrain 2 : 3 + gardien contre 3 avec droit d''attaque tournant. Les attaquants partent du dépôt de ballons entre les mini-buts et essaient de tirer vers le but avec gardien. Si les défenseurs récupèrent le ballon, ils contre-attaquent vers les mini-buts et, s''ils réussissent, font tourner le droit d''attaque.

Organisation : Après 6 minutes à chaque fois, changement de terrains (3 joueurs par équipe changent), 4 tours pour que tout le monde ait joué sur les deux terrains.',null,'1460176138'),
('f3866707-af9d-4ed1-b393-50a0cc81285a','tr','1''e 1''den 3''e 3''e geçiş','Küçültülmüş sahada iki takım, her biri bir kalenin yanında yer alır. 1. takım önce karşı tarafa bir pas oynar ve kalelere doğru 1''e 1 oynanır. Bir oyuncu gol atar atmaz, diğer takımdan ikinci bir oyuncu katılır ve kontra atak yapabilir. Bu iki oyuncu şimdi karşı kaleye gol atarsa, ilk takımdan bir oyuncu 2''ye 2''ye tamamlar ve tekrar hücum edilir. Bu, 3''e 3''e ulaşılana kadar sürer.',null,'4190870682'),
('1a3ceb79-1ce8-423a-a805-bfebd983091f','tr','Kaos topu','İki takım birbirine karşı oynar. Her takımın kendi topu vardır; top arka çizginin gerisinden oyuna sokulur. Takım büyüklüğüne göre topu oyuna sokan oyuncu sonra sahaya girer ya da girmez.

Her iki takım da en fazla üç voleybol temasıyla kendi topunu karşı sahaya oynamaya çalışır. Zıplamadığı sürece tüm voleybol teknikleri serbesttir.

Bir takım kendi topuyla hata yaparsa, diğer top oynanmaya devam etmelidir. Bu sırada ilk top yeniden oyuna sokulabilir. İki takım aynı anda hata yaparsa da oyun devam eder.

Bir sayı yalnızca her iki top da artık oyunda olmadığında ve bir takım iki ralliyi de kazandığında sayılır. En az bir top oyunda olduğu sürece oynanmaya devam edilir.

Her sayıdan sonra iki takım da voleybolda olduğu gibi saat yönünde bir pozisyon döner. Bir takım 15 sayıya ulaşana kadar oynanır.',null,'1938647052'),
('1f013e01-2687-4e29-818a-2897d63be1a0','tr','İki dokunuş','İki oyuncu, iki üç metre mesafeden birbirine kısa yüksek paslar verir. Her pastan sonra top yerde bir kez sekebilir.',null,'2936129712'),
('e6edd7ef-f10b-47ae-a372-69d7d6cceadd','tr','Kral turnuvası / Şampiyonlar Ligi','En az iki saha kurulur (daha fazla sahayla da olur). Birkaç tur oynanır ve her turdan sonra kazanan takım bir saha yukarı çıkar, kaybeden takım bir saha aşağı iner. Sonunda son turdan sonra en yüksek sahada kazanan takım galip gelir.
3 ile 6 oyunculu takımlarla küçültülmüş saha formatında oynanır.',null,'597754413'),
('eb9e5e8c-fecb-4b8f-bf65-0022623a8f03','tr','Sprint: Eğri koşular, temel','Tamamen doğrusal sprintlerin aksine burada oyuna daha yakın bir yön değişikliği vardır. Tam hızla koşulmalıdır.
Isınma için önce yumuşak, sonra giderek keskinleşen yön değişiklikleri yapılmalıdır. 10 metre sprint mesafesi için bir dakika ara verilmelidir.',null,'2377859693'),
('05b13b80-92a8-4653-87aa-b1d8d8a0ea4c','tr','Temel dayanıklılık','Saha çevresinde turlar koşulur ve her kenarın belirli görevleri vardır. Amaç, nispeten düşük yoğunlukta bir futbol maçının düzensiz koşu davranışını taklit etmek ve aynı zamanda temel dayanıklılığı geliştirmektir. Bu tür yük, oyuncular uzun bir sakatlıktan döndüğünde ve henüz genel takım antrenmanına katılamadığında uygundur. Egzersizin tamamı koşulur; sarı hunilerin arasında iki hızlanma vardır ve çubuklardan sonraki son kısım yürüyerek yapılabilir.',null,'2009530533'),
('b93fa1ed-c828-4132-af65-47d6f2195d83','tr','Topu korumak','Her çocuğun sınırlı bir alanda ayaklarında bir top vardır. Topu olan her dört çocuğa karşılık topsuz bir çocuk (kovalayan) vardır. Topsuz çocuklar bir top kazanmaya çalışır; topu kaybeden çocuk yeni kovalayan olur. Topu yeni kazanan çocuğa hemen saldırılamaz. Alan büyüklüğü çocuk sayısına esnek biçimde uyarlanabilir.',null,'402007131'),
('d0fef651-0667-47de-9456-d540ac5ec893','tr','Turnuva','Farklı kalelerle üç küçültülmüş sahada mini bir turnuva düzenlenir. Şut bölgeli mini kaleler, sayı kazanmak için içinden çalım atılması gereken çubuk kaleler ve serbest oyun için normal gençlik kaleleri vardır.',null,'3994032939'),
('c1cdb233-696d-4f1c-a230-aac0f263a788','tr','Büyük maç 11''e 11','Tüm sahada kurallara uygun büyük bir maç.',null,'944069680'),
('279cd21a-1626-49b1-baf5-a4050091e081','tr','3''lü ritimde ısınma','Üçlü bir grup ağa dik olarak çalışır. Herkes ağın bir tarafındadır, ağın üzerinden oynanmaz. Bir pozisyon ağın yanındadır, diğeri ağa dik olarak sahada istenen bir mesafe geridedir. Bir pozisyonda bir oyuncu, diğerinde arka arkaya iki oyuncu bulunur. İkisinin öndeki olanın topu vardır. İlk temas, karşıdaki ortağa parmak pasıyla oynanır ve oyuncu topunun peşinden koşar. Şimdi top, 3''lü ritimde (set - hücum - savunma) pozisyonlar arasında gidip gelmelidir. Hücum ve savunma eyleminden sonra ilgili oyuncu olduğu yerde kalır ve yalnızca set temasını yapmışsa kendi topunun peşinden koşar.

İpuçları:
Üçlü grubun temaslarını yüksek sesle söylemek ritmi korumaya yardımcı olur.

Başlangıçta üç temas da parmak pasıyla yapılabilir. Sonra savunma teması bilek pasıyla, hücum teması giderek sertleşen parmak pasıyla yapılabilir. Hücum eden yeterince isabetli ve savunan yeterince beceriliyse yumuşak vurulabilir. Burada da vuruş sertliği sonradan artırılabilir.

İdeal olan 3''lü gruplardır. Sayıya göre bir ya da birkaç dörtlü grup mümkündür. Toplam 5 kişilik grupta beşli bir grup da çalışır.

Varyasyonlar:
Yalnızca hücumdan sonra koşmak.
Yalnızca savunmadan sonra koşmak.',null,'553913924'),
('7fe76916-0516-4274-980a-0fd33000e3bc','tr','Merkezden oynamak','İki küçük takım birbirine karşı oynar. Saha ortasına 2x2 metrelik bir baklava dilimi yerleştirilir. Bu baklavanın içinde bir çocuğa pas verilmeden bitirişe gidilemez. Top kaybından sonra görev yeniden başlar.
Genel zorluk, ayrıca asgari bir pas sayısı belirlenerek artırılabilir.
Baklavadan yalnızca oyunla geçmek yeterliyse zorluk azalır.',null,'3447056295'),
('b6c1bad9-9579-4d22-a624-af22fc90affc','tr','Rondo: temel','Sınırlı bir alanda 4''e 1 oynanır. Ortadaki kişi topa dokunursa, topu en son oynayan kişiyle yer değiştirebilir.
Kişi başına top teması sınırlanarak zorluk artırılabilir.',null,'3942760811'),
('5d922500-778b-4b5b-a41f-f606dde20eea','tr','Power Play','Bir takım büyük kalenin yanında (savunmacılar) yer alır, ikinci takım (hücumcular) mini kaleler arasında beş pozisyona dağılır. İlk takım iki savunmacı, ikinci takım üç hücumcu çıkarır. Oyun, dışarıdan hücumculardan birine verilen ilk pasla başlar. Sonra hücumcular bitirişe ulaşmalıdır. Kaleci topu tutarsa ya da savunmacılar topu kazanırsa, kendileri mini kalelere şut atabilir.
Bir top dışarı çıkar ya da kaleye girer girmez, bir sonraki top doğrudan dışarıdan oynanır. Toplam beş top oynanır, sonra yeniden düzenlenir. Ofsaytlı oynanır.',null,'3430033535'),
('9005e150-91fe-48c4-bbed-f1d9ac2b47fd','tr','Bayrak yarışı','Grup 3''lü takımlara bölünür. Huniler arasındaki mesafe 10 metredir ve her takıma bir şerit verilir. Bir komutla her takımın ilk kişisi karşıdaki huninin etrafında koşar ve dönüşte bir sonraki kişiyle eli çırpar.
Çok çeşitli hareket biçimleri kullanılmalıdır.
Örneğin:
1. tur sprint
2. tur geri geri
3. tur sıçrama koşusu
4. tur emekleyerek
5. tur ileri takla
Amaç, mümkün olduğunca çeşitli hareket kalıplarını yansıtmaktır.',null,'1876451790'),
('ab44ea8a-6310-4e52-8552-f7252fcd8968','tr','Renk oyunu','Bir kişi başlangıç hunisinde durur. Antrenör arka arkaya dört renk söyler ve bunlar o sırayla tam hızla koşulmalıdır. Her huniden sonra bir sonrakine gitmeden önce başlangıç hunisine dokunmak gerekir. Mesafe yaklaşık 3-4 metredir, yükten sonra en az 2 dakika ara verilir. Her kişi egzersizi üç kez yapmalıdır.',null,'2268931555'),
('9d6e24ea-cc6e-4bde-a520-ffcd48d7330e','tr','Pas varyasyonu','Sınırlı üç sahada her birinde bir grup vardır ve topu birbirlerine gidip gelir şekilde oynarlar. İlk sahada yalnızca tek dokunuş serbesttir, ikinci sahada iki dokunuş zorunludur, üçüncü sahada yalnızca zayıf ayakla oynanır. Bu kısıtlamalar istenildiği gibi değiştirilebilir. Birkaç dakika sonra sahalar döner.',null,'2442907311'),
('e72fcf5f-277f-4f0b-a354-9c2e7a32854c','tr','Sokak futbolu','Mümkün olduğunca çok mini saha kurulur ve 1''e 1 ile 2''ye 2 serbestçe oynanır. Mini kalelere, seken duvarlara ve çalım çizgilerine oynanabilir. Birkaç dakika sonra değişilir.',null,'36095456'),
('b8ae15e7-67fc-4489-90e4-f8df03834992','tr','Pas varyasyonu + derinlik pası','Sınırlı üç sahada her birinde bir grup vardır ve topu birbirlerine gidip gelir şekilde oynarlar. İlk sahada yalnızca tek dokunuş serbesttir, ikinci sahada iki dokunuş zorunludur, üçüncü sahada yalnızca zayıf ayakla oynanır. Bu kısıtlamalar istenildiği gibi değiştirilebilir. Birkaç dakika sonra sahalar döner.
Birinci saha ile üçüncü saha arasında, orta sahanın oyununu bozmadan aynı anda bir top gidip gelmelidir.
Bunu kolaylaştırmanın basit bir yolu sahaları büyütmektir.',null,'4182186136'),
('7fb62790-7c8e-40bf-b36f-a8bc000e10bd','tr','Topla derinlik koşusu','İki oyuncu karşılıklı durur. Aralarında yan yana beş huni vardır. Hücum eden çocuk hunilerden birine eliyle dokunmalı ve sonra hunilerin etrafında ters yönde koşmalıdır. Savunan çocuk aynı huniye dokunmalı ve sonra savunma yapmalıdır. Dışarıdan koşunun içine derinlik pası oynanır ve hücum eden çocuk başarılı bir bitiriş dener. Kale ile huni sırası arasındaki mesafe en az 15 m olmalıdır. Roller her turdan sonra değişir.',null,'249638177'),
('2275c976-600e-414b-b14d-76bff5b5d4ee','tr','Çift ceza sahası: ortalar','İki takım kalelerin yanında sıra halinde durur; sağda ve solda dışarıda takımların orta yapacak diğer oyuncuları bulunur. Dışarıdan bir başlangıç hareketiyle ilk kişi ceza sahasına girer ve bir orta alır. Bitirişten sonra hemen değişmelidir. Diğer taraftan karşı takımdan bir kişi için orta gelir ve bu kez bitiriş 1''e 1 yapılır. Bu 5''e 5''e kadar değiştirilebilir. En fazla dört ortadan sonra yeniden düzenlenir.',null,'1815490176'),
('1f4c1877-1ecd-4351-838a-eb3a306e6ce5','tr','Üç renkli oyun','Aynı büyüklükte üç takım vardır. Her zaman iki takım (A + B) üçüncüye (C) karşı oynar. Topa sahip iki takımın amacı, topu kendi aralarında mümkün olduğunca uzun süre tutmaktır. Savunan takım topu geri kazanmaya çalışır. C takımı topu kazanır kazanmaz, topu kaybeden takım ortaya geçer. Böylece topa sahip iki takımın ve savunanların kompozisyonu sürekli değişir.',null,'1451136951'),
('923a37e9-08e8-4380-a22c-2e28005bf531','tr','Kanatlardan oyun','İki küçük takım birbirine karşı oynar. Saha kenarında üçgenler kurulmuştur. Bu üçgenlerin içinde bir çocuğa pas verilmeden bitirişe gidilemez. Top kaybından sonra görev yeniden başlar.
Genel zorluk, ayrıca asgari bir pas sayısı belirlenerek artırılabilir.
Üçgenden yalnızca oyunla geçmek yeterliyse zorluk azalır.',null,'1378965568'),
('cac005c6-222d-47ed-be58-ed74bc813f51','tr','Rondo: varyasyon','Dört rondo sahası kurulur. Dördün üçünde normal oynanır; dördüncü saha dinlenme sahasıdır. Aktif sahalardan birinde bir hata olur ve bir çocuğun ortaya geçmesi gerekirse, o çocuk dinlenme sahasına koşar ve orada ortada kalır. Böylece yeni bir dinlenme sahası oluşur. Bir sonraki çocuk hatadan sonra oraya koşar. Bu şekilde sahalar arasında sürekli bir geçiş olur.',null,'1820346571'),
('79a9de45-87d9-4f09-96fc-687f988bf068','tr','Topa alışma','Her çocuğun ayaklarında bir top vardır ve sınırlı bir alanda çalım atar. Dışarıdan daha fazla çeşitlilik için top kontrolü türü hakkında komutlar verilebilir.',null,'517391235'),
('b069d6fd-df00-4cdc-b0c1-e516e79a68dc','tr','Kalecisiz topun peşinden koşmak','Sahanın her ucunda iki mini kale vardır. Yan çizgilere belirli aralıklarla huniler yerleştirilir ve her birinin üzerinde bir top durur. Bir top dışarı çıkarsa ya da kaleden yan atılırsa, topa en son dokunan kişi onu getirmelidir. Bu sırada diğer takım, sayısal üstünlükle başka bir topla oynamaya devam edebilir. Geri getirilen top boş huninin üzerine konulduğunda iki takım yeniden tamamlanır.',null,'630742069'),
('bea6ca37-a73a-472e-8d8b-7a5b7298401b','tr','Tek kalecili oyun','Sahanın bir tarafında kaleci olan bir kale, sahanın diğer tarafında iki mini kale vardır. Her golden sonra kalecili takım değişir. Yani A takımı mini kalelerden birine gol atarsa, başlama vuruşu olmadan devam edilir ve top yine onundur. Ancak şimdi kalecili kaleye hücum etmelidir.',null,'2215043325'),
('89852b73-1479-48da-b4f5-6e138e8fed66','tr','İple çekme','İki takım birbirine karşı oynar. Antrenör kolay bir top (alternatif olarak bir hücum topu) oynar ve bu top için mücadele edilir. Mevkilere göre de oynanabilir.

3''ten başlayan ortak bir skor vardır. Bir takım yukarı, diğeri aşağı sayar. Bir takım 6''ya ya da diğeri 0''a ulaşırsa, bir Big Point şansı kazanır. Bunun için bir servis atar. Servis atan takım bundan bir sayı kazanırsa, takım bir Big Point alır. Aksi halde bir şey olmaz ve oyun yeniden 3''ten başlar.

Her servisten sonra dönülür. Bir takım 5 Big Point''e ulaşınca oyun biter.',null,'373236717'),
('2ce79707-9eb3-4749-a0df-4021fa9c9851','tr','Büyük pozisyon oyunu','Takımlar gerçek oyuna yakın bir diziliş alır. Sayısal üstünlükle hücum eden takım topu kendi sıraları arasında tutmaya çalışır. Savunan takım topu geri kazanıp bitirişe ulaşmaya çalışır. Top kaybından sonra topu mümkün olan en kısa sürede geri kazanmak gerekir. Hücum eden takımın da bir bitiriş fırsatı olabilir.',null,'1813904992'),
('ce8dd980-25d1-4352-8bff-9197f468cc23','tr','Ragbi','İki gol bölgesi vardır. Topu olan takım, pas vererek topu karşı gol bölgesine taşımaya çalışır. Savunan takım bunu engellemeye çalışır. Ragbinin temel ilkeleri geçerlidir: top elle yalnızca geriye pas verilebilir ve rakibe yalnızca kendi gol bölgesine sırtı dönükken müdahale edilebilir. Saha büyüklüğüyle yoğunluk büyük ölçüde değiştirilebilir. Daha büyük saha daha yüksek hızlar, daha çok alan ve daha sert mücadeleler demektir. Küçük saha daha çok mücadele getirir ama temasta daha az sertlik.',null,'3121117387'),
('8e57031b-7d9d-4f56-86a3-645868d436c4','tr','Sprint: temel','Oyuncular ilk kez doğrusal sprint antrenmanıyla karşılaşır. Hızlanma ve hareket kalıpları çalışılır. Mesafeler en fazla 15 m''dir. Koşulan her 10 m için bir dakika ara!
3x5 metre hızlanma
3x10 metre sprint
2x15 metre sprint
Egzersiz 1''e 1 yarışma olarak kurulabilir.',null,'384031759'),
('8b10491b-a6dc-4c8c-9ff6-c8dc79f1128b','tr','Pas karesi','İki oyuncu için 1x1 metrelik bir kare kurulur. Oyuncular topu karenin iki kenarından geçecek şekilde düz bir çizgide birbirine paslar. Topu alan kişi, bir sonraki pas başka bir koridordan oynanabilsin diye topu sola ya da sağa alır.
Karmaşıklık, top teması sayısıyla kolayca ayarlanır. Pas oyunu akıcı olunca bir yarışmaya geçilebilir ve diğer kişiyi aldatmaya çalışılabilir.',null,'1584416323'),
('64480267-1b1e-448e-bf4d-90a70d4cacf5','tr','Kalkış ve duruş','Oyuncular birbiri ardına maksimum hızlanmayla ilk huniye çıkar ve ona dokunmak için önünde durmalıdır. Sonra çubuğun etrafında bir yön değişikliği ve bir sonraki huniye yeni bir hızlanma gelir. Bu sıra dört kez tekrarlanır. Hızlanma mesafesi 5 metredir, her parkurdan sonra en az 1 dakika ara verilir.
Egzersiz 3-4 kez yapılmalıdır.',null,'535091654'),
('ea74cde0-11b7-40bd-a27d-41f389a2931b','tr','Küçük pozisyon oyunu','Sayısal üstün takım, sahada oyuna yakın bir dizilişte yer alır ve topu kendi sıraları arasında tutmaya çalışır. Sayısal olarak az olan takım topu geri kazanıp hızlı bir bitiriş bulmaya çalışır. Top kaybından sonra topu mümkün olan en kısa sürede geri kazanmak gerekir.',null,'3347230571'),
('275d86b0-4b2e-48d2-bfe8-467b57a918dc','tr','Pas koridoru','Saha iki yarıya bölünür. Ortada 2 metre genişliğinde bir şerit vardır. Hücum eden takım iki yarıya eşit dağılır, savunan takım şeridin içinde yer alır. Hücum eden takım topu ortadan karşı tarafa geçirmeye çalışırken savunanlar bunu engellemek ister. Belirli aralıklarla takımlar değişir.',null,'309269966'),
('9b2ecc33-59a3-4322-9c4b-1b1cd6e5176e','tr','Mücadele: yakalamaca','Oyuncular 4/1 oranında bölünür. 4 oyuncunun topu vardır ve belirli bir alanda çalım atar. Topsuz kişi mücadelelerle bir top kazanmaya çalışır. Başarırsa, topu kaybeden kişi yeni kovalayan olur. Oyun 4/1 ya da 3/1 oranında kolayca ölçeklendirilebilir.',null,'3800365255'),
('0317f4df-5feb-4743-b294-a7749316dd14','tr','Tenis-futbol','Sahalar huni ile sınırlandırılır ve ortaya yüksek hunilerden bir bariyer, bir file ya da aralarında ip olan iki çubuk yerleştirilir. 1''e 1 ya da 2''ye 2 oynanır. Top, seken topa vole vuruşuyla diğer yarıya oynanmalıdır. Top yerde bir kez sekebilir ve geri göndermek için üç dokunuş hakkı vardır.
Egzersizin basit gerilemesi: sekme sayısını artırmak.',null,'9120331'),
('29256485-0fb0-46fa-886c-8a2c4a1f8a52','tr','Topsuz yakalamaca','Oyuncular huniler yanında karşılıklı durur. Hücum eden taraf, savunan tarafın dokunmasına yakalanmadan aynı taraftaki iki huni kapısından geçmelidir. Savunan taraf huni kapısından çapraz geçmeli ve sonra boş kalan huni kapısını savunmalıdır. Huni kapıları yaklaşık 10 m aralıklıdır.',null,'3741258872'),
('7ac86327-7851-491c-a757-b55777b771c4','tr','Çift ceza sahası','Ceza sahasının iki katı büyüklüğündeki sahada oyun. Her golden sonra golü yiyen takım değiştirilir.',null,'675238139'),
('c9f40379-9dcb-4997-8053-0fabf40b9ec8','tr','2''ye 2 ve 1''e 1','Kurulum: iki saha (yaklaşık 25 x 20 m), 2. saha orta çizgili ve mini kaleli (4 oyuncu), 3. saha kaleli (sırayla 14 oyuncu).

2. saha akışı (1''e 1): İlk oyuncu sahaya doğru çalım atar, bir hareket yapar ve orta çizgiden önce mini kalelerden birine şut atar. Sonra bir ileri takla atar (ya da kısaca yere oturup kalkar) ve sonraki oyuncuya karşı savunmacı olur. Bu, öncekinin bitirişiyle aynı anda yola çıkar. Goller yalnızca orta çizgi çalımla geçildikten sonra sayılır. Savunmacı topu kazanırsa, karşı mini kalelere kontra atak yapar.

2''ye 2 şut saatli akış: Antrenör hücum çiftine pas verir; çift hemen topla çıkar ve 10 saniye içinde bitirmelidir (her saniyeyi yüksek sesle saymayın). Savunmacılar topu kazanırsa karşı kaleye kontra atak yaparlar. En fazla bir geçiş anı.',null,'267137865'),
('f55eadcf-5cd9-490c-b945-818b424832c4','tr','Koşu tekniğiyle top becerisi','Kurulum: bir hibrit saha. Her biri 5 oyunculu dört takım, her takımın 2 topu var.

Akış: Bir top takım içinde ayakla paslanır, diğeri elle atılır. Pasını verdikten sonra pas veren, dış hunilerden birinin etrafından dolaşır ve koşu tekniği egzersizleri yapar (topuk kalçaya, dizler yukarı, yan adımlar, çapraz adımlar …). Bir top sahadan çıkarsa, herkes söylenen bir denge egzersizi yapar.

Varyasyonlar: Temas sınırları belirlenir. Tüm toplar yerdedir; bir komutla bir takım «top avcısı» olur ve mümkün olduğunca hızlı tüm rakip topları kaleye paslamaya çalışır; iki topunu da kaybeden avcılara destek verir.',null,'3040084707'),
('6bcc088a-ac63-4d1a-80bd-797986a6192b','tr','Üçgende çalım ve kesme','Kurulum: A, B, C hunileriyle yedi üçgen (yaklaşık 15 x 4 m) işaretlenir; A huni noktasında her birinin topuyla 2 oyuncu durur.

Akış: Bir oyuncu A huni noktasında durarak topu sağ ayağın iç tarafı, sağ ayak tabanı, sol ayağın iç tarafı ve sol ayak tabanıyla dönüşümlü olarak bir yandan diğerine «çeker». Diğeri A''dan B''ye çalım atar, bir hareket yapar ve C''ye kadar çalım atmaya devam eder. Orada topu keser ve B''ye geri çalım atar, yeniden bir hareket yapar ve A''ya kadar çalım atar. 45 saniye sonra görev değişir.

Varyasyon: A''daki oyuncu iç yerine dış ayak sırtını kullanır.

Koçluk: Çalım ayağını değiştirin. Hareketten sonra tempo değişimi ekleyin. Hareketi ve kesme hareketini kendilerinin değiştirmesine izin verin, bu yaratıcılığı destekler. İkinci oyuncu beklemez, top kullanımını çalışır.

Kaynak: Almanya antrenman felsefesine göre (DFB, 2024), s. 60. Açıklama ve çizim kendimize aittir.',null,'3796896325'),
('b63a19ba-a826-4ccc-b6b6-ff8004422c86','tr','«Beyaz köpekbalığı» yakalamaca oyunu','Kurulum: Ortada «derin deniz» şeridi olan, yan yana iki saha (yaklaşık 20 x 16 m). 2 çocuk derin denizde «beyaz köpekbalığı» (kovalayan) olur, diğerleri balıktır ve «sığ denizde» (saha 1) başlar.

Akış: Balıklar köpekbalıklarından kaçınarak derin denizden geçip diğer sahaya ulaşmaya çalışır. Yakalanan da köpekbalığı olur. Köpekbalıkları sayısal üstünse, oyun 2 yeni kovalayanla başlar.

Varyasyonlar: Her çocuğun topu vardır ve köpekbalıklarından kaçınarak çalım atar. Balıklar «yumurtalarını» (topları) sahanın ucuna bırakır.',null,'1221973302'),
('19dc60de-d8ae-4c79-bafe-da6df7c1e2c3','tr','Top çalma','Kurulum: Bir saha (yaklaşık 20 x 16 m). 6''şar çocuklu iki takım karşılıklı yan çizgilerde durur («korsan gemileri»). Her yan çizginin arkasında «korsan hazinesi» olarak 8 top (ya da yelek/huni) bulunur.

Akış: Bir komutla çocuklar «suyun» içinden düşman gemisine koşar, orada bir hazine alır ve onu kendi gemilerine çalımlarla getirir. Bir dakika sonra hangi takımın kendi tarafında daha çok top var?',null,'2019258847'),
('29130546-a9a3-49cb-9486-3714bbe8186c','tr','Taraf seçmek','Oyuncular başlangıç pozisyonunda yaklaşık 12 metre arayla karşılıklı durur. Bir taraftaki kişilerin topu vardır ve onu düz bir çizgide diğer grubun ilk kişisine paslarlar. Gruplar arasında ortada sağda ve solda huni kapıları vardır. Topu olan kişi bunlardan birinin içinden çalım atmak ister. İlk kişi savunmaya çalışır. Topu olan kişi iki huni kapısından birinin içinden çalım atar atmaz, sonraki tur başlayabilir.',null,'2631870687'),
('f3ef565d-cf88-4eb2-a919-93d320cd4f16','tr','Hazine avcıları (toplu yakalamaca)','Kurulum: Yaklaşık 25 x 20 m''lik bir saha. 15 çocuğun ayaklarında bir futbol topu vardır, 3 çocuk «hazine avcısıdır» ve elinde başka türde (futbol olmayan) bir top tutar.

Akış: Hazine avcıları toplarıyla diğer çocukların toplarını («hazineleri») devirmeye çalışır. Diğerleri sahada çalım atar ve hazinelerini korur. Bir hazine avcısı bir topu vurursa, etkilenen çocuk da hazine avcısı olur. Hazinesi olan son 3 çocuk kazanmıştır. Herkes bir kez hazine avcısı olana kadar oynanır.',null,'1954596186'),
('e005f340-9b09-4320-95d0-d25f2d835ea4','tr','Dönüş haklı altıgen oyunu (iki saha)','Kurulum: Her biri yaklaşık 33 m derinliğinde (çift ceza sahası) ve 25 m genişliğinde, her birinde bir gençlik kalesi ve 2 mini kale olan, mini kaleler arasında toplar bulunan iki hibrit saha.

Saha 1: Köşe hunileri içeri kaydırılarak altıgen oluşturulur. Sahada 4''e 4 ve ayrıca çapraz ve derinlikte 2''şer pasör (2 temas). Goller bir kez sayılır, dışarıdan bir ortadan sonra çift sayılır.

Saha 2: Dönen hücum haklı 3 + kaleci, 3''e karşı. Hücumcular mini kaleler arasındaki top deposundan çıkar ve kalecili kaleye şut atmaya çalışır. Savunmacılar topu kazanırsa mini kalelere kontra atak yapar ve başarırlarsa hücum hakkını döndürür.

Organizasyon: Her 6 dakikada bir sahalar değişir (takım başına 3 oyuncu değişir), herkesin iki sahada da oynaması için 4 tur.',null,'1460176138')
on conflict (exercise_id, lang) do update set
  name = excluded.name, description = excluded.description, material = excluded.material,
  source_hash = excluded.source_hash, updated_at = now();
