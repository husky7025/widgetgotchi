// (agy) zodiac v1 · 십이지 순서로 설정, 트레이, 도감, 그림이 공유한다.
(() => {
  const animals = {
    rat:     ['쥐','🐭','콩쥐','#c4c2ed','#8881bb'],
    ox:      ['소','🐮','우유소','#fff6df','#835549'],
    tiger:   ['호랑이','🐯','호두범','#ffb445','#723c28'],
    rabbit:  ['토끼','🐰','달토끼','#fff5f4','#ff9bb4'],
    dragon:  ['용','🐲','여의용','#72dfc1','#258b91'],
    snake:   ['뱀','🐍','새싹뱀','#b2df6e','#528d54'],
    horse:   ['말','🐴','밤송말','#df9560','#733932'],
    sheep:   ['양','🐑','구름양','#fff4dc','#dda373'],
    monkey:  ['원숭이','🐵','재롱이','#b57856','#784332'],
    rooster: ['닭','🐔','꼬꼬','#fff8dc','#ef4b43'],
    dog:     ['개','🐶','누룽이','#ffce82','#b66b38'],
    pig:     ['돼지','🐷','복돼지','#ffb5c8','#f47e9a'],
  };
  if (typeof window !== 'undefined') window.Zodiac = animals;
  if (typeof module !== 'undefined') module.exports = animals;
})();
