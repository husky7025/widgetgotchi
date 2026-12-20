// (agy) bodyFit v1
// 체형표: 캐릭터마다 의상을 얹는 기준 위치(x, y)와 크기(scale)를 한곳에 모은다.
// 값은 v2.0.0까지 sprites.js 여섯 곳에 흩어져 있던 숫자와 같다(모습은 달라지지 않는다).
(() => {
  const BODY = {
    cat: { x: 80, y: 130, scale: 1 },
    bot: { x: 80, y: 130, scale: 1 },
    slime: { x: 80, y: 139, scale: 0.8 },
    friend: { x: 80, y: 130, scale: 1 }, // 토끼·강아지 등 친구 팩 공통
  };
  const fitFor = (kind) => BODY[kind] || BODY.cat;
  const api = { BODY, fitFor };
  if (typeof window !== 'undefined') window.BodyFit = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
