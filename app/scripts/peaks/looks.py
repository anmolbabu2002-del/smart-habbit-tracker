# The light on each mountain, in its three places. It begins quiet and misty, and ends with the hour that mountain is known for.
from draw import M
def mix(a,b,t): f=lambda h:[int(h[i:i+2],16) for i in (1,3,5)]; return ' '.join('#'+''.join('%02x'%round(x*(1-t)+y*t) for x,y in zip(f(c),f(b))) for c in a.split())
def dim(k,t,to,mist,**o):
    """The same mountain in early, misty light"""
    m=M[k]; return dict(rock=mix(m['rock'],to,t),ice=mix(m.get('ice','#c4cce8 #ffffff'),to,t*.6),grass=mix(m['grass'],to,t*.7),sky=mix(m['sky'],to,t),far=mix(m['far'],to,t*.6),mist=mist,sunat=(*m['sunat'][:2],mix(m['sunat'][2],to,t*.5)),haze=(.0,.50),**o)
sun=lambda x,y,q=.040,c='#fffaf0':(x,y,q,c,None)
LOOK={
# warm rock over the bay; ends with the evening sun low on the water
'sugarloaf':dict(all=dict(wood=('round',.075,.8),rocks=.3,ways={}),legs=[
  dim('sugarloaf',.34,'#dfeaf0','#e9f0ee',leaf='#2c6a5c #8fc48a',sea='#a9d6dc #7cc0cc'),
  dict(leaf='#2a7362 #a4d488',sea='#a8dce0 #4fb2c4',mist='#eef2e4'),
  dict(rock='#7a6f98 #ffd2a0',grass='#3c7a6a #d2d080',leaf='#2f6a5e #b8c874',sky='#6fa8e2 #c4cfe6 #ffd9a4 #ffc07e',mist='#ffe0b4',sunat=(.83,.93,'#fff0b8'),disc=[sun(.83,.93)],far='#b49cc0 #9486b4',sea='#ffd49c #5f8fc4',hills=[(9,8,6,'#b49cc0',.8,0)],isles=[(70,13,34,16),(300,9,30,24),(338,6,22,40)])]),
# the wall; ends with its famous cloud pouring over the edge
'table':dict(all=dict(wood=('round',.034,1.3),mid=.5,eye={2:(0,.0,0,10)}),legs=[
  dim('table',.30,'#e2ebf4','#e6ecee',leaf='#3f7a70 #a4c890'),
  dict(sea='#b4dcee #5aa6d6',mist='#eef2ea'),
  dict(rock='#6278ac #ffe4c4',grass='#3a8478 #c0dc98',sky='#3f94e2 #84c2f2 #d2eefa #fbf6e6',mist='#eef6f6',cloth=(.97,'#ffffff'),rocks=0,sunat=(.80,.40,'#ffffff'),far='#8fb8de #6f9fd0',sea='#bfe6f4 #3f98d6',hills=[(10,9,5,'#8fb8de',.8,0),(3,6,7,'#6f9fd0',.8,0)])]),
# green hillside; ends above a morning fog with the Highlands standing out of it
'nevis':dict(all=dict(wood=('pine',.046,.9)),legs=[
  dim('nevis',.40,'#d8dfe6','#dfe4e6',leaf='#3d6a62 #9abf8c'),
  dict(cloud=(.36,.35,'#fbf6f0','#c4c8d6')),
  dict(rock='#6f7496 #f6d9b4',grass='#507a66 #d8d686',leaf='#3f6e5c #b8c874',sky='#6fa4e0 #b4d0ea #f8e6c8 #ffdca4',mist='#fbead0',sunat=(.17,.92,'#fff4d2'),disc=[sun(.17,.92)],far='#a8accc #8c96be',cloud=(.72,1,'#fffaf0','#c2bfd8'),isles=[(92,14,46,26),(318,17,52,20),(268,9,34,46)])]),
# gum woods and snow; ends in the pink belt of dusk
'kosciuszko':dict(all=dict(wood=('round',.050,1.1)),legs=[
  dim('kosciuszko',.34,'#dfe8f2','#e6ecf0',leaf='#3f7a6c #9cc890'),
  dict(cloud=(.36,.30,'#ffffff','#c6d4ea')),
  dict(rock='#5a629c #f8c8b8',ice='#a9b8ea #fff0ec',grass='#44707c #c4c890',sky='#4f7fcc #9cb0e0 #f0bcd0 #f8d4cc',mist='#f0d4dc',sunat=(.24,.95,'#ffe4dc'),far='#a89cc8 #8c88bc',cloud=(.70,.9,'#fff2f0','#b8a8d0'),hills=[(12,9,4,'#a89cc8',.75,0),(3,7,6,'#8c88bc',.8,0)],glow=.55)]),
# ends in gold over the sea
'olympus':dict(all=dict(wood=('pine',.046,1.0),side=-1),legs=[
  dim('olympus',.32,'#e4e2ea','#ece6e4',leaf='#4f7466 #a8bc84'),
  dict(cloud=(.40,.30,'#fff4e4','#d4bfcc')),
  dict(rock='#7f6ca4 #ffd49c',ice='#c0b4e0 #fff2da',sky='#5f98e0 #b4cdea #ffe0a8 #ffc872',mist='#ffe2ac',sunat=(.82,.92,'#fff2b4'),disc=[sun(.82,.92)],far='#c4a4b8 #a890b8',sea='#ffd890 #4f8cc8',hills=[(11,9,5,'#c4a4b8',.8,0)],isles=[(66,10,40,14),(330,7,34,30),(110,5,26,46)])]),
# ends with the sunrise over the clouds
'fuji':dict(all=dict(wood=('pine',.050,1.2),tree=.36),legs=[
  dict(rock='#64709f #b3b6d2',ice='#a9b5de #e9edfa',grass='#4a6f86 #9dbbb4',leaf='#2f5570 #86aea6',sky='#8ea2d2 #b3c0e2 #cfd6ec #e2e2ee',mist='#d9deed',sunat=(.22,.62,'#efe8f0'),far='#a5b2d6 #8c9dc8',haze=(.0,.50)),
  dict(cloud=(.42,.45,'#fff3ee','#cdb8dc')),
  dict(rock='#77609a #e8bda6',ice='#b9a8dc #fff1d8',grass='#5d7f8c #cfc79a',sky='#7d9ede #c9c3e6 #ffd3b0 #ffe2a8',mist='#ffe6c4',sunat=(.16,.93,'#fff3cf'),disc=[sun(.16,.93)],far='#d9b4c4 #c39fc2',cloud=(.72,1,'#fff4de','#c9a3c6'))]),
# ends with the snow turning pink
'blanc':dict(all=dict(wood=('pine',.044,1.0),tree=.26),legs=[
  dim('blanc',.34,'#dbe6f2','#e0eaf2',leaf='#33616c #8ab4a0'),
  dict(cloud=(.40,.30,'#ffffff','#b8cdea')),
  dict(rock='#5c5c9c #f4b8a8',ice='#94a0e0 #ffdcd0',sky='#3f78cc #8cace4 #f4bccc #ffd2b4',mist='#f4d0d4',sunat=(.18,.94,'#ffe6c8'),far='#a49ccc #8890c4',cloud=(.68,1,'#ffece4','#a4a4d8'),isles=[(300,22,40,18),(350,30,34,14),(86,16,40,34)],ice2=0)]),
# ends in a golden evening over the savannah
'kilimanjaro':dict(all=dict(wood=('flat',.060,.38),rocks=.8,mid=.4,tree=.42),legs=[
  dim('kilimanjaro',.28,'#e6e0e2','#ece2d8',leaf='#5f7a58 #b4bc74',plain='#a8a878 #dccf98'),
  dict(leaf='#5a7050 #c4b864',plain='#a89464 #e8cc8c',cloud=(.36,.25,'#fff0d8','#d8a8a0')),
  dict(rock='#7c5480 #ffbc78',ice='#b4a0d8 #fff0d0',grass='#6c6458 #e0bc68',sky='#7f9ce4 #dcb8d0 #ffc078 #ffd27c',mist='#ffd694',sunat=(.83,.91,'#fff2ac'),disc=[sun(.83,.91,.048,'#fff8dc')],far='#d09c98 #b484a0',cloud=(.68,.62,'#ffecc0','#d08c94'),plain='#b88c5c #f0cc80',isles=[(74,15,46,24)])]),
# bare rock; ends in the red light of the last hour
'aconcagua':dict(all=dict(wood=('pine',.05,0),rocks=1.4),legs=[
  dim('aconcagua',.30,'#dfe4e2','#e6e2d8'),
  dict(cloud=(.36,.25,'#fff8e8','#ccbcc4')),
  dict(rock='#7c4c80 #ffa870',ice='#a894d4 #ffe4cc',sky='#4f8cc8 #a4b4d8 #ffc8a0 #ffb07c',mist='#ffd0a8',sunat=(.17,.93,'#ffeebc'),disc=[sun(.17,.93)],far='#b890b0 #9c80b0',cloud=(.62,.85,'#ffe8cc','#b48cb8'),isles=[(300,24,44,18),(346,18,38,34),(88,13,36,30)])]),
# begins in the dark; ends with the first gold on a wall of ice
'annapurna':dict(all=dict(wood=('pine',.044,1.1),tree=.22),legs=[
  dict(rock='#403c78 #9c84b8',ice='#7874b8 #dcd0ec',grass='#34406c #6c80a4',leaf='#26305c #6478a0',sky='#262a68 #54509c #8c78b4 #b894bc',mist='#8c80b4',sunat=(.18,.8,'#c8a8cc'),far='#6c64a4 #585498',haze=(.0,.46),stars=60,glow=.3),
  dict(cloud=(.40,.35,'#f8ccd0','#8468a8')),
  dict(dark=0,rock='#6c5498 #ffb48c',ice='#a898dc #ffeed4',sky='#4f7cd0 #a8a8e0 #ffc4a8 #ffd88c',mist='#ffdcb8',sunat=(.17,.92,'#fff4c4'),disc=[sun(.17,.92)],far='#b08cbc #9080bc',cloud=(.66,1,'#fff0d8','#b898c8'),isles=[(290,30,34,16),(344,40,44,16),(84,22,44,28)])]),
# begins at blue dusk; ends in a clear night, with the moon
'k2':dict(all=dict(wood=('pine',.05,0),rocks=.8,side=-1),legs=[
  dict(dark=0,rock='#44568c #b8c4dc',ice='#7c94cc #f0f5fc',sky='#6c8cc8 #98b4dc #c4d4e8 #e0e4ec',mist='#d0dcea',sunat=(.22,.7,'#f4ece8'),far='#94a8d0 #7c94c4',haze=(.0,.50),stars=0),
  dict(sky='#2a3c80 #4c68ac #8c9ccc #d4b4c8',mist='#a0b0d4',cloud=(.36,.30,'#d8e0f4','#6c84bc'),stars=26),
  dict(rock='#1c2a60 #86a4e4',ice='#4c68b8 #eef5ff',sky='#080e34 #122660 #2c5098 #6c9cd0',mist='#6c94c8',stars=150,milky=.45,sunat=(.80,.30,'#b8d0ff'),disc=[(.80,.30,.050,'#f4f8ff',-.62)],glow=.34,far='#30509c #26428c',cloud=(.62,1,'#b8d0f4','#2c4a94'),isles=[(70,34,40,16),(118,22,34,30),(330,18,44,34)])]),
# ends with the whole Himalaya below you
'everest':dict(all=dict(wood=('pine',.05,0),rocks=.8),legs=[
  dict(rock='#444880 #a898b8',ice='#7c88cc #e4e2f4',sky='#2c3678 #5c60a8 #9c8cc0 #ccaac8',mist='#a49cc8',sunat=(.80,.8,'#e0c0d4'),far='#746cb0 #625ea4',haze=(.0,.48),stars=40,glow=.35),
  dict(cloud=(.38,.35,'#ffd8d0','#8c7cc0')),
  dict(dark=1,rock='#50549c #ffb488',ice='#8c9ce8 #fff0dc',sky='#142c74 #2c5cb0 #7ca8dc #ffdca8',mist='#d4d4e8',sunat=(.83,.94,'#fff0c0'),disc=[sun(.83,.94,.036)],far='#8c94d0 #7480c4',cloud=(.58,.95,'#fff2e4','#8c98d4'),glow=.6,isles=[(24,36,34,12),(66,48,40,16),(112,30,36,14),(296,34,36,12),(340,52,44,18),(376,30,34,26),(90,24,50,44),(318,22,46,48)])]),
# ends under the Milky Way
'maunakea':dict(all=dict(wood=('round',.046,.8),tree=.40),legs=[
  dict(dark=0,rock='#64608c #e8b8a4',ice='#a4a4dc #fff0ec',grass='#34706c #a8c890',leaf='#285c5c #8cb884',sky='#6c94d8 #b8b8e0 #ffccb4 #ffdcb0',mist='#f4d8cc',sunat=(.80,.86,'#fff0cc'),far='#b0a4cc #9490c0',haze=(.0,.46),stars=0,sea='#ffd8b8 #7c9ccc',glow=.72),
  dict(sky='#2c3478 #645ca4 #c084a8 #f4b098',mist='#c098b8',cloud=(.46,.45,'#f0c0c8','#6c5c9c'),stars=46),
  dict(rock='#262a5c #9088c0',ice='#7c8cd0 #f8f0ff',sky='#060a28 #12184c #2c3078 #6c5c9c',mist='#6c6098',stars=190,milky=1,sunat=(.80,.96,'#c490b0'),glow=.35,far='#3c3c78 #30346c',cloud=(.68,1,'#a89cd0','#302f68'),isles=[(72,13,60,24)])]),
# Mars: rust in the morning haze; ends with its two small moons
'pavonis':dict(all=dict(wood=('pine',.05,0),rocks=.7,stone=.022,mid=.3),legs=[
  dim('pavonis',.30,'#ecd8c4','#f0dac0',plain='#c89478 #e8bc98'),
  dict(plain='#c08468 #ecb48c'),
  dict(dark=1,rock='#7c4058 #ffac7c',grass='#7c4058 #ffac7c',sky='#5c4468 #a87480 #e8ac90 #fcd8a8',mist='#ecb898',sunat=(.22,.92,'#ffecc8'),disc=[(.78,.38,.020,'#fff0e0',-.5),(.62,.56,.008,'#ffe8d8',None)],stars=30,far='#c08478 #a87078',plain='#a8645c #e8a07c',hills=[(9,7,5,'#c08478',.8,0)],glow=.62)]),
# Mars: dust; ends with a blue sunset
'ascraeus':dict(all=dict(wood=('pine',.05,0),rocks=.7,stone=.022,mid=.3),legs=[
  dict(dark=0,rock='#8c6070 #ecb494',grass='#8c6070 #ecb494',sky='#d0a08c #e4bc9c #f0d4b8 #f4e0c8',mist='#ecd0b4',sunat=(.76,.6,'#fff4e4'),far='#d4a894 #c49484',haze=(.0,.50),stars=0,plain='#c08c74 #e4b494'),
  dict(dark=1,sky='#8c6470 #b48c88 #d4b0a4 #d0d0d4',mist='#cca8a0',plain='#a07064 #d49c80',stars=0),
  dict(rock='#46304e #d88c78',grass='#46304e #c47c70',sky='#241e3c #54465c #8c8094 #8cc8f0',mist='#a4a4b8',sunat=(.82,.92,'#c4ecff'),disc=[sun(.82,.92,.026,'#f4fcff')],far='#6c5c78 #5c5070',plain='#4c3850 #94707c',stars=70,hills=[(8,6,5,'#6c5c78',.8,0)],glow=.85)]),
# the highest of all: ends at the edge of space
'mons':dict(all=dict(wood=('pine',.05,0),rocks=.7,stone=.022,mid=.3),legs=[
  dict(rock='#6c3c58 #e8a084',grass='#6c3c58 #e8a084',sky='#7c4c64 #b4707c #e0a08c #f0c4a0',mist='#dca48c',sunat=(.22,.7,'#ffe4c0'),far='#b0707c #985c70',haze=(.0,.46),stars=0,plain='#a05c60 #dc987c'),
  dict(sky='#38204c #74385c #c46c68 #f4a880',mist='#d48c78',plain='#7c4054 #cc7c6c',stars=60),
  dict(rock='#38204a #e09078',grass='#38204a #d07c6c',sky='#04030e #0a0820 #181238 #3c2450',mist='#8c5068',sunat=(.20,.97,'#ffd8b0'),disc=[sun(.20,.93,.026)],stars=230,milky=.55,curve='#ff9c74 #6c3450',far='#6c3c5c #583050',glow=.4)]),
}
