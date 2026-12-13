// Approximate values per 100 g, based on typical reference figures for each food.
// Carbs are TOTAL carbohydrate (fibre included).
// Name | aliases | category | kcal | protein | carbs | fat | fibre | units (grams each; the first is the default serving)
const RAW = `
Soyabean (dry)|soyabean,soybean,soya bean,soya,soy,raw soyabean,bhatmas|pulse|446|36.5|30.2|19.9|9.3|handful:30,cup:186,katori:120
Soyabean (boiled)|boiled soyabean,cooked soyabean,boiled soybean|pulse|172|18.2|8.4|9|6|katori:120,cup:172
Soya chunks (dry)|soya chunks,soya chunk,nutrela,meal maker,soya nuggets,soya badi,soya wadi,soya granules|pulse|345|52|33|0.5|13|katori:40,cup:60,piece:2
Soya chunks (cooked)|cooked soya chunks,boiled soya chunks,soaked soya chunks|pulse|115|17.3|11|0.2|4.3|katori:120,cup:170,piece:6
Tofu|soya paneer,soy paneer|pulse|76|8|1.9|4.8|0.3|piece:25,slice:40,cup:250
Tofu (extra firm)|firm tofu,extra firm tofu|pulse|144|17.3|2.8|8.7|2.3|piece:25,slice:40,cup:250
Edamame|green soyabean|pulse|121|11.9|8.9|5.2|5.2|cup:155,katori:100
Rajma (boiled)|boiled rajma,kidney beans,cooked rajma|pulse|127|8.7|22.8|0.5|6.4|katori:130,cup:177
Rajma (dry)|raw rajma,dry rajma,raw kidney beans|pulse|337|22.5|61.3|1.1|15.2|katori:100,cup:184
Rajma curry|rajma,rajma masala,rajma sabzi|curry|120|5.5|15|4.2|4.5|katori:150,bowl:250,cup:220
Rajma chawal|rajma rice|meal|130|4|21.5|3|2.5|plate:350,bowl:250
Chickpeas (boiled)|boiled chana,boiled chickpeas,chickpeas,chickpea,kabuli chana,safed chana,boiled chole|pulse|164|8.9|27.4|2.6|7.6|katori:125,cup:164
Chickpeas (dry)|raw chana,dry chana,raw chickpeas,dry chickpeas|pulse|378|20.5|63|6|12.2|katori:100,cup:200
Kala chana (boiled)|kala chana,black chana,boiled kala chana,black chickpeas|pulse|150|8.5|24|2.4|8|katori:125,cup:164
Kala chana (dry)|raw kala chana,dry kala chana|pulse|364|19|61|6|17|katori:100,cup:200
Roasted chana|bhuna chana,roasted gram,roasted chickpeas,bhuna hua chana|snack|369|22|58|6|17|handful:30,katori:60,cup:120
Chole (curry)|chole,chana masala,chole masala,chhole,chana|curry|150|6|19|5.5|5|katori:150,bowl:250,cup:220
Dal (cooked)|dal,daal,dal tadka,dal fry,lentils,yellow dal,lentil|curry|105|5.5|14.5|3|3.5|katori:150,bowl:250,cup:230
Dal makhani|daal makhani,maa ki dal,black dal|curry|140|5.5|13|7.5|3.5|katori:150,bowl:250,cup:230
Moong dal (dry)|raw moong dal,dry moong dal|pulse|348|24.5|60|1.2|8.2|katori:100,cup:200
Moong dal (cooked)|moong dal,boiled moong,cooked moong,moong,mung beans|pulse|105|7|19.2|0.4|7.6|katori:150,cup:200
Moong (whole, dry)|raw moong,green gram,sabut moong|pulse|347|23.9|62.6|1.2|16.3|katori:100,cup:207
Moong sprouts|sprouts,moong sprout,sprouted moong,ankurit moong|pulse|30|3|5.9|0.2|1.8|katori:80,cup:104
Moong dal chilla|chilla,cheela,moong chilla,moong dal cheela|bread|180|9|21|6.5|4|piece:80
Besan chilla|besan cheela|bread|200|8.5|22|8.5|4|piece:80
Masoor dal (dry)|raw masoor dal,dry masoor dal,red lentils raw|pulse|352|24.6|63.4|1.1|10.7|katori:100,cup:192
Masoor dal (cooked)|masoor dal,masoor,red lentils|pulse|116|9|20.1|0.4|7.9|katori:150,cup:198
Toor dal (dry)|raw toor dal,raw arhar dal,dry toor dal|pulse|343|21.7|62.8|1.5|15|katori:100,cup:200
Toor dal (cooked)|toor dal,arhar dal,tur dal,arhar|pulse|121|6.8|23.2|0.4|6.7|katori:150,cup:200
Urad dal (dry)|raw urad dal,dry urad dal|pulse|341|25.2|59|1.6|18.3|katori:100,cup:207
Urad dal (cooked)|urad dal,urad|pulse|105|7.5|18.3|0.6|6.4|katori:150,cup:200
Chana dal (dry)|raw chana dal,dry chana dal|pulse|360|21|60|5|12|katori:100,cup:200
Chana dal (cooked)|chana dal|pulse|140|8|23|2|5|katori:150,cup:200
Besan|gram flour,chickpea flour|grain|387|22.4|57.8|6.7|10.8|tbsp:8,cup:92,katori:70
Sattu|chana sattu|grain|390|22|62|6.5|14|tbsp:10,scoop:30,glass:40
Sambar|sambhar|curry|60|2.7|8.5|1.8|2.2|katori:150,bowl:250,cup:240
Green peas|peas,matar,mutter|veg|81|5.4|14.5|0.4|5.7|katori:100,cup:145
Hummus|humus|dip|166|7.9|14.3|9.6|6|tbsp:15
Paneer|raw paneer,panir,paneer cubes|dairy|296|19|3|23|0|piece:20,slice:30,cup:150,katori:100
Paneer (low fat)|low fat paneer,high protein paneer,lite paneer|dairy|190|24|5|8|0|piece:20,slice:30,cup:150
Milk (toned)|milk,toned milk,cow milk,doodh,cows milk|dairy|58|3.1|4.7|3|0|glass:250,cup:200
Milk (full cream)|full cream milk,whole milk,full fat milk|dairy|86|3.2|4.8|6|0|glass:250,cup:200
Milk (double toned)|double toned milk,low fat milk|dairy|46|3.2|4.8|1.5|0|glass:250,cup:200
Milk (skimmed)|skim milk,skimmed milk,fat free milk|dairy|34|3.4|5|0.1|0|glass:250,cup:200
Buffalo milk|bhains ka doodh|dairy|97|3.8|5.2|6.9|0|glass:250,cup:200
Soy milk|soya milk|drink|54|3.3|6.3|1.8|0.6|glass:250,cup:240
Almond milk|unsweetened almond milk|drink|15|0.6|0.3|1.2|0.2|glass:250,cup:240
Oat milk||drink|47|1|6.7|1.5|0.8|glass:250,cup:240
Curd|dahi,yogurt,yoghurt,plain curd,plain yogurt|dairy|61|3.5|4.7|3.3|0|katori:150,cup:245,bowl:250,tbsp:15
Greek yogurt|greek yoghurt,hung curd,greek curd|dairy|97|9|4|5|0|katori:150,cup:245,tbsp:15
Greek yogurt (fat free)|fat free greek yogurt,nonfat greek yogurt|dairy|59|10.2|3.6|0.4|0|katori:150,cup:245
Raita|boondi raita,cucumber raita|dairy|55|2.8|5|2.5|0.5|katori:150,cup:240
Buttermilk|chaas,chhachh,chaach,mattha|drink|25|1.2|2|1.2|0|glass:250,cup:240
Lassi (sweet)|lassi,sweet lassi|drink|75|2.6|11|2.2|0|glass:250
Cheese|cheddar,cheddar cheese|dairy|403|22.9|3.4|33.3|0|slice:20,cube:25,piece:25,cup:110
Cheese slice (processed)|cheese slice,processed cheese,amul cheese|dairy|308|18|5|24|0|slice:20,cube:25,piece:20
Mozzarella|mozzarella cheese|dairy|300|22.2|2.2|22.4|0|slice:28,cup:110
Cottage cheese||dairy|98|11.1|3.4|4.3|0|cup:220,katori:150
Butter|makhan,amul butter|fat|717|0.9|0.1|81|0|tsp:5,tbsp:14
Ghee|desi ghee|fat|897|0|0|99.7|0|tsp:5,tbsp:14
Cream|malai,fresh cream|dairy|249|2.5|3.5|25|0|tbsp:15
Khoya|mawa|dairy|421|14.6|20.5|31.2|0|tbsp:15,katori:100
Condensed milk|milkmaid|sweet|321|7.9|54.4|8.7|0|tbsp:20
Milk powder|dairy whitener|dairy|496|26.3|38.4|26.7|0|tbsp:8,scoop:25
Whey protein|whey,protein powder,protein shake powder,whey isolate,whey powder|supp|398|78|8|6|0|scoop:33,tbsp:10
Protein bar||supp|350|33|38|11|8|bar:60,piece:60
Egg (boiled)|egg,eggs,anda,boiled egg,whole egg,raw egg,andaa|egg|155|12.6|1.1|10.6|0|piece:50
Egg white|egg whites,boiled egg white,anda white|egg|52|10.9|0.7|0.2|0|piece:33
Egg yolk|yolk|egg|322|15.9|3.6|26.5|0|piece:17
Omelette|omelet,egg omelette,fried egg|egg|188|11|1.2|15.5|0|piece:110
Scrambled eggs|scrambled egg|egg|149|10|1.6|11|0|piece:60,cup:220
Egg bhurji|anda bhurji|egg|170|10.5|3|13|0.6|katori:120,plate:150
Egg curry|anda curry|curry|130|7.5|4|9.5|0.8|katori:180,bowl:250
Chicken breast (cooked)|chicken breast,grilled chicken,grilled chicken breast,boiled chicken,boiled chicken breast,cooked chicken breast|meat|165|31|0|3.6|0|piece:120,cup:140
Chicken breast (raw)|raw chicken breast,raw chicken|meat|120|22.5|0|2.6|0|piece:170
Chicken (cooked)|chicken,cooked chicken,roast chicken,roasted chicken|meat|190|28.9|0|7.4|0|piece:80,cup:140,plate:200
Chicken thigh|chicken thighs|meat|209|26|0|10.9|0|piece:80
Chicken drumstick|drumstick,chicken leg,leg piece|meat|172|28.3|0|5.7|0|piece:55
Chicken curry|chicken masala,chicken gravy|curry|140|13|4|8|0.8|katori:180,bowl:250,plate:300
Butter chicken|murgh makhani|curry|170|12|5.5|11|0.9|katori:180,bowl:250
Tandoori chicken||meat|165|23|3|6.5|0.4|piece:100
Chicken tikka|chicken tikka kebab|meat|150|22|3.5|5.3|0.5|piece:35,plate:210
Chicken biryani|biryani|meal|165|8.5|19|6|0.9|plate:350,bowl:250,katori:150
Chicken nuggets|nuggets|meat|296|15|18|18|1|piece:18
Fried chicken|kfc,crispy chicken|meat|260|21|9|15.5|0.4|piece:110
Mutton (cooked)|mutton,lamb,goat,cooked mutton|meat|258|25.6|0|16.5|0|piece:40,katori:150
Mutton curry|mutton masala,rogan josh|curry|175|14|3.5|11.5|0.6|katori:180,bowl:250
Keema|mutton keema,chicken keema,minced meat|meat|215|19|3|14|0.6|katori:150
Beef (cooked)|beef|meat|250|26|0|15|0|piece:85
Pork (cooked)|pork|meat|242|27|0|14|0|piece:85
Bacon||meat|541|37|1.4|42|0|slice:8,piece:8
Fish (cooked)|fish,rohu,machli,grilled fish,fish fillet|fish|128|22|0|4.5|0|piece:100
Fish curry|machli curry|curry|120|13|3|6|0.5|katori:180,bowl:250
Fried fish|fish fry|fish|215|18|9|12|0.5|piece:90
Salmon|grilled salmon|fish|206|22.1|0|12.4|0|piece:120
Tuna (canned)|tuna,canned tuna|fish|116|25.5|0|0.8|0|can:120,cup:150
Prawns|prawn,shrimp,jhinga|fish|99|24|0.2|0.3|0|piece:8,katori:100
Roti|chapati,chapatti,phulka,wheat roti,rotis,tawa roti|bread|285|9.8|55|4|8|piece:40
Missi roti|besan roti|bread|285|11|48|7|7|piece:60
Bajra roti|bajre ki roti|bread|230|6.5|46|3|7|piece:60
Jowar roti|bhakri,jowar bhakri|bread|225|5.8|48|1.8|5|piece:60
Makki roti|makki ki roti,corn roti|bread|230|4.8|44|4|4.5|piece:70
Tandoori roti||bread|280|9.5|57|1.5|6|piece:70
Paratha|plain paratha,lachha paratha,parantha|bread|326|6.4|45.4|13.2|5|piece:80
Aloo paratha|aloo parantha,potato paratha|bread|235|5.5|34|9|4|piece:120
Paneer paratha|paneer parantha|bread|267|9.5|31|12|3.5|piece:130
Naan|plain naan|bread|291|9.6|50|5.7|2.1|piece:90
Butter naan|garlic naan|bread|320|9|49|10|2|piece:95
Kulcha||bread|290|8|50|6|2.2|piece:80
Puri|poori|bread|365|7.5|45|18|5.5|piece:25
Bhatura|bhature|bread|330|7.5|46|13|2|piece:80
Rice (cooked)|rice,chawal,white rice,cooked rice,steamed rice,boiled rice,basmati rice|grain|130|2.7|28.2|0.3|0.4|katori:125,cup:160,bowl:200,plate:250
Rice (raw)|raw rice,uncooked rice,dry rice,kaccha chawal|grain|360|6.6|79.3|0.6|1.3|katori:100,cup:185
Brown rice (cooked)|brown rice,cooked brown rice|grain|123|2.7|25.6|1|1.6|katori:125,cup:195,plate:250
Brown rice (raw)|raw brown rice|grain|367|7.5|76.2|3.2|3.6|katori:100,cup:185
Jeera rice||grain|155|2.8|27.5|3.6|0.5|katori:125,cup:160,plate:250
Veg pulao|pulao,pulav,vegetable pulao,matar pulao|meal|140|3|22|4.5|1.6|katori:130,plate:250,cup:160
Veg biryani|vegetable biryani|meal|150|3.5|22|5.3|1.8|plate:300,katori:150,bowl:250
Fried rice|veg fried rice|meal|165|3.8|25|5.5|1.3|plate:300,katori:140,bowl:250
Lemon rice||meal|165|3|27|5|1|katori:130,plate:250
Curd rice|dahi chawal|meal|105|3|16|3|0.4|katori:150,bowl:250,plate:300
Khichdi|khichri,dal khichdi|meal|115|4|18|3|1.9|katori:150,bowl:250,plate:300
Poha|poha cooked,cooked poha,kanda poha|meal|138|2.8|23|4.2|1.4|plate:180,katori:120,bowl:200
Poha (dry)|raw poha,flattened rice|grain|346|6.6|77|1.2|2|katori:40,cup:60
Upma|rava upma,suji upma|meal|125|3|18|4.5|1.6|plate:200,katori:130,bowl:200
Idli|idly,idlis|meal|125|4.5|26|0.6|1.2|piece:45
Dosa|plain dosa,sada dosa|meal|168|4|28|4.5|1.3|piece:90
Masala dosa||meal|175|4|25|6.5|2|piece:170
Uttapam|uthappam|meal|160|4.2|25|5|1.6|piece:130
Medu vada|vada,sambar vada|snack|285|9|28|16|5|piece:50
Oats (dry)|oats,rolled oats,oat,raw oats,quaker oats|grain|379|13.2|67.7|6.5|10.1|katori:40,cup:80,tbsp:8,scoop:40
Oats porridge (water)|oatmeal,cooked oats,oats porridge|grain|71|2.5|12|1.5|1.7|bowl:240,cup:234
Oats with milk|milk oats,oats milk porridge|grain|98|4|14|3|1.5|bowl:250,cup:240
Muesli||grain|360|10|66|7|8|katori:50,cup:85
Corn flakes|cornflakes,cereal|grain|375|7|84|0.9|3|katori:30,cup:30,bowl:40
Granola||grain|465|10|64|20|7|katori:50,cup:110
White bread|bread,bread slice|bread|266|8.9|49.4|3.3|2.7|slice:28,piece:28
Brown bread||bread|250|9|46|3|4.5|slice:30,piece:30
Whole wheat bread|wheat bread,atta bread|bread|252|12.5|42.7|3.5|6|slice:32,piece:32
Multigrain bread||bread|265|13.4|43.3|4.2|7.4|slice:32,piece:32
Pav|bun,dinner roll,burger bun|bread|280|8.5|52|4|2.5|piece:40
Wheat flour (atta)|atta,wheat flour,whole wheat flour|grain|340|13.2|72|2.5|10.7|katori:90,cup:120,tbsp:8
Maida|refined flour,all purpose flour|grain|364|10.3|76.3|1|2.7|katori:90,cup:125,tbsp:8
Suji|rava,semolina,sooji|grain|360|12.7|72.8|1|3.9|katori:100,cup:167,tbsp:10
Ragi flour|ragi,nachni,finger millet|grain|320|7.3|72|1.3|11.5|katori:90,cup:120,tbsp:8
Bajra flour|bajra,pearl millet|grain|361|11.6|67.5|5|11|katori:90,cup:120
Jowar flour|jowar,sorghum|grain|345|10.6|72|3.5|6.7|katori:90,cup:120
Quinoa (cooked)|quinoa,cooked quinoa|grain|120|4.4|21.3|1.9|2.8|katori:130,cup:185
Quinoa (raw)|raw quinoa,dry quinoa|grain|368|14.1|64.2|6.1|7|katori:100,cup:170
Dalia (dry)|raw dalia,broken wheat,bulgur,dry dalia|grain|342|12.3|75.9|1.3|12.5|katori:80,cup:140
Dalia (cooked)|dalia,cooked dalia,daliya|grain|83|3.1|18.6|0.2|4.5|bowl:200,katori:150,cup:182
Pasta (cooked)|pasta,boiled pasta,macaroni,spaghetti|grain|158|5.8|30.9|0.9|1.8|cup:140,plate:250,bowl:200
Pasta (dry)|raw pasta,dry pasta|grain|371|13|74.7|1.5|3.2|cup:90
White sauce pasta|alfredo pasta|meal|160|5|18|7.5|1|plate:250,bowl:220
Red sauce pasta|arrabiata pasta,tomato pasta|meal|130|4|21|3.5|1.8|plate:250,bowl:220
Noodles (cooked)|noodles,boiled noodles|grain|138|4.5|25|2.1|1.2|cup:160,plate:250,bowl:200
Chowmein|chow mein,hakka noodles,veg noodles|meal|160|4|23|6|1.6|plate:250,bowl:200
Maggi (dry)|maggi,instant noodles,maggi packet,yippee|meal|427|8.2|63.5|15.7|3.6|packet:70,piece:70
Maggi (cooked)|cooked maggi|meal|150|2.8|21.5|5.4|1.2|bowl:200,plate:250
Sabudana khichdi|sabudana|meal|195|2.5|30|7.5|1|katori:130,plate:200
Makhana|fox nuts,foxnuts,lotus seeds,phool makhana|snack|340|9.7|76.9|0.1|7.6|handful:10,cup:20,bowl:30
Sweet corn|corn,bhutta,boiled corn|veg|96|3.4|21|1.5|2.4|cup:145,katori:100,piece:100
Popcorn|pop corn|snack|387|12.9|77.8|4.5|14.5|cup:8,bowl:25,packet:60
Paneer butter masala|butter paneer,paneer makhani|curry|230|8.5|7.5|18.5|1.2|katori:150,bowl:250
Palak paneer|spinach paneer|curry|150|7.5|5.5|11|2|katori:150,bowl:250
Matar paneer|mutter paneer|curry|155|7|8.5|10.5|2.3|katori:150,bowl:250
Shahi paneer|paneer sabzi,paneer curry|curry|225|8|7.5|18.5|1|katori:150,bowl:250
Kadai paneer|kadhai paneer,karahi paneer|curry|185|9|6.5|14|1.7|katori:150,bowl:250
Paneer bhurji||curry|230|13|5|17.5|1.1|katori:120,plate:150
Paneer tikka||snack|220|14|6|15.5|1.2|piece:35,plate:210
Aloo gobi|gobi sabzi,aloo gobhi,gobhi sabzi|curry|95|2.2|11|5|2.6|katori:130,bowl:220
Aloo matar|aloo mutter|curry|100|2.7|13|4.3|2.7|katori:150,bowl:250
Jeera aloo|aloo sabzi,aloo ki sabzi,potato sabzi|curry|125|2.2|18|5|2.2|katori:130,bowl:220
Bhindi sabzi|bhindi masala,bhindi fry|curry|103|2|9|7|3.3|katori:120
Baingan bharta|bharta|curry|88|1.7|8|6|3|katori:130
Mix veg|mixed vegetables,mix veg sabzi,sabzi,sabji,vegetable curry,mixed veg|curry|95|2.5|10|5.3|3|katori:130,bowl:220
Palak saag|saag,sarson ka saag,palak sabzi|curry|80|2.8|5.5|5.5|2.6|katori:150
Lauki sabzi|lauki ki sabzi,ghiya sabzi|curry|60|1|5|4.2|1.3|katori:150
Kadhi pakora|kadhi|curry|110|3.5|9|6.7|1|katori:150,bowl:250
Malai kofta|kofta|curry|200|5|11|15.5|1.6|katori:150
Pav bhaji (bhaji)|bhaji,pav bhaji|curry|110|2.5|13|5.5|3|katori:150,plate:250
Coconut chutney|nariyal chutney|dip|225|4|9|20|5|tbsp:15,katori:60
Green chutney|mint chutney,chutney,pudina chutney|dip|43|2|7|1|2.5|tbsp:15
Pickle|achar|dip|185|1.5|8|17|3|tsp:7,tbsp:15,piece:8
Potato (boiled)|potato,aloo,boiled potato,boiled aloo|veg|87|1.9|20.1|0.1|1.8|piece:150,cup:150
Potato (raw)|raw potato|veg|77|2|17.5|0.1|2.1|piece:150
Sweet potato|shakarkandi,shakarkand|veg|90|2|20.7|0.2|3.3|piece:130
Onion|pyaz,pyaaz|veg|40|1.1|9.3|0.1|1.7|piece:110,slice:10
Tomato|tamatar|veg|18|0.9|3.9|0.2|1.2|piece:120,slice:15
Cucumber|kheera,kakdi|veg|15|0.7|3.6|0.1|0.5|piece:200,slice:7
Carrot|gajar|veg|41|0.9|9.6|0.2|2.8|piece:60
Beetroot|chukandar,beet|veg|43|1.6|9.6|0.2|2.8|piece:100
Spinach|palak|veg|23|2.9|3.6|0.4|2.2|katori:100,cup:30
Broccoli||veg|34|2.8|6.6|0.4|2.6|cup:90,katori:90
Cauliflower|gobi,gobhi,phool gobhi|veg|25|1.9|5|0.3|2|cup:107,katori:100
Cabbage|patta gobhi,band gobhi|veg|25|1.3|5.8|0.1|2.5|cup:89,katori:80
Capsicum|bell pepper,shimla mirch|veg|26|1|6|0.3|2.1|piece:120
Green beans|beans,french beans|veg|31|1.8|7|0.2|2.7|cup:100,katori:100
Mushroom|mushrooms,button mushroom|veg|22|3.1|3.3|0.3|1|cup:70,piece:18
Okra|bhindi,lady finger|veg|33|1.9|7.5|0.2|3.2|cup:100,piece:12
Brinjal|baingan,eggplant,aubergine|veg|25|1|5.9|0.2|3|piece:200
Bottle gourd|lauki,ghiya|veg|14|0.6|3.4|0|0.5|cup:116
Bitter gourd|karela|veg|17|1|3.7|0.2|2.8|piece:80
Pumpkin|kaddu|veg|26|1|6.5|0.1|0.5|cup:116
Zucchini||veg|17|1.2|3.1|0.3|1|piece:200
Radish|mooli|veg|16|0.7|3.4|0.1|1.6|piece:100
Lettuce||veg|15|1.4|2.9|0.2|1.3|cup:36
Garlic|lehsun,garlic clove|veg|149|6.4|33|0.5|2.1|piece:3,tsp:5
Ginger|adrak|veg|80|1.8|17.8|0.8|2|tsp:5,piece:10
Green salad|salad,kachumber|veg|25|1.2|5|0.2|1.6|bowl:150,plate:150,katori:100
Vegetable soup|veg soup,soup|curry|35|1|6|0.8|1|bowl:240,cup:200
Tomato soup||curry|46|1|8|1.2|0.9|bowl:240,cup:200
Banana|kela,bananas|fruit|89|1.1|22.8|0.3|2.6|piece:110
Apple|seb,apples|fruit|52|0.3|13.8|0.2|2.4|piece:180,slice:25
Orange|santra,kinnow,mosambi|fruit|47|0.9|11.8|0.1|2.4|piece:130
Mango|aam|fruit|60|0.8|15|0.4|1.6|piece:200,cup:165
Papaya|papita|fruit|43|0.5|10.8|0.3|1.7|cup:145,bowl:200,slice:100
Watermelon|tarbooz|fruit|30|0.6|7.6|0.2|0.4|cup:152,bowl:250,slice:280
Muskmelon|kharbuja|fruit|34|0.8|8.2|0.2|0.9|cup:160,bowl:200
Grapes|angoor,grape|fruit|69|0.7|18.1|0.2|0.9|cup:150,piece:5
Pomegranate|anar|fruit|83|1.7|18.7|1.2|4|piece:180,cup:174
Guava|amrood|fruit|68|2.6|14.3|1|5.4|piece:100
Pineapple|ananas|fruit|50|0.5|13.1|0.1|1.4|cup:165,slice:84
Strawberry|strawberries|fruit|32|0.7|7.7|0.3|2|piece:12,cup:150
Blueberries|blueberry|fruit|57|0.7|14.5|0.3|2.4|cup:148,handful:40
Kiwi||fruit|61|1.1|14.7|0.5|3|piece:70
Pear|nashpati|fruit|57|0.4|15.2|0.1|3.1|piece:170
Peach|aadu|fruit|39|0.9|9.5|0.3|1.5|piece:150
Plum|aloo bukhara|fruit|46|0.7|11.4|0.3|1.4|piece:65
Avocado||fruit|160|2|8.5|14.7|6.7|piece:150
Chikoo|sapota,chiku|fruit|83|0.4|20|1.1|5.3|piece:100
Litchi|lychee|fruit|66|0.8|16.5|0.4|1.3|piece:10
Jackfruit|kathal|fruit|95|1.7|23.3|0.6|1.5|cup:150
Jamun|black plum|fruit|60|0.7|15.6|0.2|0.6|piece:8,cup:135
Amla|indian gooseberry|fruit|44|0.9|10.2|0.6|4.3|piece:40
Lemon|nimbu|fruit|29|1.1|9.3|0.3|2.8|piece:60
Dates|khajoor,khajur,date|fruit|282|2.5|75|0.4|8|piece:8
Raisins|kishmish|fruit|299|3.1|79.2|0.5|3.7|handful:25,tbsp:10
Dried figs|anjeer,fig,figs|fruit|249|3.3|63.9|0.9|9.8|piece:12
Coconut (fresh)|coconut,nariyal|fruit|354|3.3|15.2|33.5|9|piece:45,tbsp:6,cup:80
Coconut water|nariyal pani|drink|19|0.7|3.7|0.2|1.1|glass:250,cup:240
Almonds|almond,badam,badaam|nut|579|21.2|21.6|49.9|12.5|piece:1.2,handful:28,tbsp:9
Cashews|cashew,kaju|nut|553|18.2|30.2|43.9|3.3|piece:1.6,handful:28
Walnuts|walnut,akhrot|nut|654|15.2|13.7|65.2|6.7|piece:4,handful:28
Pistachios|pista,pistachio|nut|560|20.2|27.2|45.3|10.6|piece:0.7,handful:28
Peanuts (raw)|raw peanuts,raw moongfali|nut|567|25.8|16.1|49.2|8.5|handful:30,katori:80
Peanuts (roasted)|peanuts,peanut,moongfali,mungfali,roasted peanuts,groundnut|nut|585|23.7|21.5|49.7|8|handful:30,katori:80,packet:40
Peanut butter||nut|588|25|20|50|6|tbsp:16,tsp:6
Mixed nuts|dry fruits,nuts,trail mix|nut|607|20|21|54|7|handful:28,katori:80
Chia seeds|chia|nut|470|16.5|42.1|30.7|34.4|tbsp:12,tsp:4
Flax seeds|flaxseed,alsi,flax|nut|534|18.3|28.9|42.2|27.3|tbsp:10,tsp:3
Pumpkin seeds||nut|559|30.2|10.7|49|6|tbsp:10,handful:28
Sunflower seeds||nut|584|20.8|20|51.5|8.6|tbsp:9,handful:28
Sesame seeds|til,sesame|nut|573|17.7|23.4|49.7|11.8|tbsp:9,tsp:3
Cooking oil|oil,olive oil,mustard oil,sunflower oil,coconut oil,refined oil,vegetable oil|fat|884|0|0|100|0|tbsp:14,tsp:4.5,ml:0.92
Sugar|cheeni,chini|sweet|390|0|100|0|0|tsp:4,tbsp:12
Jaggery|gur,gud|sweet|383|0.4|98|0.1|0|tsp:5,piece:10,tbsp:15
Honey|shahad|sweet|304|0.3|82.4|0|0.2|tsp:7,tbsp:21
Ketchup|tomato ketchup,tomato sauce|dip|101|1|27.4|0.1|0.3|tbsp:17,tsp:6,packet:8
Mayonnaise|mayo|dip|680|1|0.6|75|0|tbsp:14,tsp:5
Jam|fruit jam|sweet|278|0.4|69|0.1|1.1|tbsp:20,tsp:7
Chocolate spread|nutella|sweet|539|6.3|57.5|30.9|3|tbsp:19,tsp:7
Samosa|aloo samosa,samosas|snack|305|5|32|18|2.5|piece:80
Kachori|kachodi|snack|370|7|42|20|4|piece:60
Pakora|pakoda,bhajiya,bhajia,onion pakora|snack|280|7|27|16|4|piece:25,plate:120
Vada pav|wada pav|snack|247|6|34|10|3|piece:150
Pani puri|golgappa,golgappe,puchka|snack|178|3.5|27|6.5|2.5|piece:20,plate:120
Bhel puri|bhel|snack|190|4.5|30|6|3.2|plate:150,katori:80
Dhokla|khaman|snack|158|6.5|24|4.5|2.4|piece:40,plate:160
Momos (veg)|momos,momo,veg momos|snack|152|4.5|25|4|1.7|piece:25,plate:150
Momos (chicken)|chicken momos,chicken momo|snack|183|10|22|6|1|piece:28,plate:170
Veg burger|burger,aloo tikki burger|snack|230|6|30|9.5|2.5|piece:150
Chicken burger||snack|245|12|25|11|1.5|piece:170
Pizza|cheese pizza,veg pizza|snack|266|11.4|33.3|10.1|2.3|slice:107,piece:107
French fries|fries,finger chips|snack|312|3.4|41.4|14.7|3.8|plate:115,cup:60
Veg sandwich|sandwich,vegetable sandwich|snack|210|6|28|8|2.5|piece:140
Cheese sandwich|grilled cheese sandwich,grilled sandwich|snack|290|11|29|14.5|1.7|piece:130
Paneer roll|paneer wrap,kathi roll,veg roll,paneer kathi roll|snack|235|8|26|11|2|piece:180
Spring roll|spring rolls|snack|230|5|26|12|2|piece:60
Potato chips|chips,lays,crisps,wafers|snack|536|7|53|34.6|4.4|packet:30,handful:20
Bhujia|namkeen,sev,aloo bhujia,mixture|snack|565|13|42|39|5|handful:30,katori:50,tbsp:8
Papad|papadum,roasted papad|snack|315|20|55|3.5|10|piece:12
Khakhra||snack|420|11|62|14|8|piece:25
Marie biscuit|marie,marie gold|snack|440|7.5|76|12|2.5|piece:5.5,packet:80
Digestive biscuit|digestive,digestive biscuits|snack|475|7|66|20|5|piece:12
Glucose biscuit|parle g,biscuit,biscuits|snack|455|6.7|77|13|2|piece:5.5,packet:55
Cookies|cookie,choco chip cookie|snack|488|5.5|64|23.5|2.4|piece:15
Rusk|toast biscuit|snack|407|11|74|7.5|3|piece:12
Gulab jamun||sweet|322|5|50|11.5|0.5|piece:45
Rasgulla|rosogolla|sweet|186|4|39|1.5|0|piece:45
Jalebi||sweet|385|3|62|14|0.7|piece:40
Besan ladoo|ladoo,laddu,laddoo,laddu besan|sweet|478|9|55|25|3.5|piece:35
Kaju katli|kaju barfi|sweet|450|9|55|22|1.5|piece:15
Barfi|burfi,milk barfi|sweet|405|9|52|18|0.5|piece:30
Gajar halwa|gajar ka halwa,carrot halwa|sweet|200|3.5|26|9.5|1.8|katori:120
Suji halwa|sooji halwa,halwa|sweet|310|3.5|42|14.5|0.8|katori:100
Kheer|rice kheer,payasam|sweet|130|3.4|19|4.5|0.3|katori:150
Peanut chikki|chikki,gajak|sweet|500|14|52|27|4|piece:20
Ice cream|icecream,vanilla ice cream|sweet|207|3.5|23.6|11|0.7|scoop:65,cup:130
Milk chocolate|chocolate,dairy milk|sweet|535|7.7|59.4|29.7|3.4|piece:7,bar:40
Dark chocolate||sweet|598|7.8|45.9|42.6|10.9|piece:10,bar:80
Cake|pastry|sweet|370|4.5|54|15.5|0.8|slice:80,piece:80
Donut|doughnut|sweet|420|5|50|22.5|1.6|piece:60
Tea (milk and sugar)|tea,chai,milk tea,masala chai|drink|38|0.9|6|1.1|0|cup:150,glass:200
Green tea|black tea,lemon tea|drink|1|0|0.2|0|0|cup:200
Coffee (milk and sugar)|coffee,milk coffee,cappuccino,latte|drink|43|1.3|6|1.5|0|cup:150,glass:240
Black coffee|americano,espresso|drink|1|0.1|0|0|0|cup:200
Cold coffee|iced coffee|drink|86|2.6|12|3|0|glass:250
Cola|coke,pepsi,soft drink,cold drink,coca cola,sprite,thums up,soda|drink|42|0|10.6|0|0|can:330,glass:250,bottle:500
Diet cola|diet coke,coke zero,diet pepsi|drink|0|0|0.1|0|0|can:330,glass:250
Orange juice|juice,fruit juice|drink|45|0.7|10.4|0.2|0.2|glass:250,cup:240
Sugarcane juice|ganne ka juice,ganna juice|drink|55|0.2|13.5|0.1|0|glass:250
Nimbu pani|lemonade,shikanji,lemon water|drink|30|0.1|7.5|0|0.1|glass:250
Mango shake|aam shake|drink|86|2.2|13.5|2.4|0.6|glass:250
Banana shake|banana milkshake,milkshake|drink|86|2.5|14|2.2|0.8|glass:250
Malt drink powder|bournvita,horlicks,boost,complan|drink|390|7|86|2|1|tbsp:10,scoop:15
Beer||alcohol|43|0.5|3.6|0|0|can:330,glass:330,bottle:650
Wine|red wine,white wine|alcohol|83|0.1|2.6|0|0|glass:150
Whisky|whiskey,vodka,rum,gin|alcohol|235|0|0.1|0|0|peg:30,shot:30
`;

export const FOODS = RAW.trim().split('\n').map(line => {
  const [name, aliases, cat, kcal, p, c, f, b, units] = line.split('|');
  return {
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name, cat,
    aliases: aliases ? aliases.split(',') : [],
    n: { kcal: +kcal, p: +p, c: +c, f: +f, b: +b },
    units: Object.fromEntries((units || '').split(',').filter(Boolean).map(u => { const [k, v] = u.split(':'); return [k, +v]; })),
  };
});

export const CAT_EMOJI = {
  pulse: '🫘', curry: '🍛', meal: '🍲', snack: '🥨', dairy: '🥛', grain: '🌾', bread: '🫓', veg: '🥦', dip: '🥣',
  egg: '🥚', meat: '🍗', fish: '🐟', fruit: '🍎', nut: '🥜', fat: '🧈', sweet: '🍯', drink: '🥤', supp: '💪', alcohol: '🍺', custom: '🍽️',
};
