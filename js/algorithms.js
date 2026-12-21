/* algorithms.js - data for the 3x3 algorithm book. */
window.ALGORITHMS = [
  // Beginner method
  { cat: 'Beginner', name: 'Insert corner (right)', alg: "R U R' U'", note: 'Lặp 1-5 lần khi góc nằm trên slot bên phải, mặt trắng hướng xuống.' },
  { cat: 'Beginner', name: 'Insert corner (left)', alg: "L' U' L U", note: 'Tương tự cho slot bên trái.' },
  { cat: 'Beginner', name: 'Second layer edge (right)', alg: "U R U' R' U' F' U F", note: 'Đưa cạnh tầng 2 vào slot bên phải.' },
  { cat: 'Beginner', name: 'Second layer edge (left)', alg: "U' L' U L U F U' F'", note: 'Đưa cạnh tầng 2 vào slot bên trái.' },
  { cat: 'Beginner', name: 'Yellow cross', alg: "F R U R' U' F'", note: 'Line: 1 lần. Chữ L: xoay đúng hướng rồi 1 lần. Dot: 2 lần.' },
  { cat: 'Beginner', name: 'Yellow corners - Sune', alg: "R U R' U R U2 R'", note: 'Đặt khối đã đúng hướng ở góc sau-trái, lặp đến khi vàng hết mặt trên.' },
  { cat: 'Beginner', name: 'Yellow corners - Anti-Sune', alg: "R U2 R' U' R U' R'", note: 'Biến thể ngược của Sune.' },
  { cat: 'Beginner', name: 'Permute last-layer corners', alg: "U R U' L' U R' U' L", note: 'Giữ 1 góc đã đúng vị trí, hoán vị 3 góc còn lại.' },
  { cat: 'Beginner', name: 'Permute last-layer edges', alg: "R U' R U R U R U' R' U' R2", note: 'Ua-perm: hoán vị 3 cạnh tầng cuối.' },

  // Triggers / building blocks
  { cat: 'Triggers', name: 'Sexy move', alg: "R U R' U'", note: 'Trigger cơ bản, dùng trong F2L, OLL, PLL.' },
  { cat: 'Triggers', name: 'Reverse sexy', alg: "U R U' R'", note: 'Ngược chiều kim đồng hồ của sexy move.' },
  { cat: 'Triggers', name: 'Sledgehammer', alg: "R' F R F'", note: 'Hay dùng cho F2L và định hướng cạnh.' },
  { cat: 'Triggers', name: 'Hedge', alg: "F R' F' R", note: 'Ngược của sledgehammer.' },

  // 2-look OLL
  { cat: 'OLL (2-look)', name: 'Orient edges (cross)', alg: "F R U R' U' F'", note: 'Tạo dấu cộng vàng: dot → line → L → cross.' },
  { cat: 'OLL (2-look)', name: 'Orient corners - Sune', alg: "R U R' U R U2 R'", note: '1 trong 2 case định hướng góc.' },
  { cat: 'OLL (2-look)', name: 'Orient corners - Anti-Sune', alg: "R U2 R' U' R U' R'", note: 'Case ngược lại.' },

  // 2-look PLL
  { cat: 'PLL (2-look)', name: 'Aa-perm', alg: "x R' U R' D2 R U' R' D2 R2 x'", note: 'Hoán vị 3 góc tầng cuối.' },
  { cat: 'PLL (2-look)', name: 'Ab-perm', alg: "x R2 D2 R U R' D2 R U' R x'", note: 'Chiều ngược của Aa.' },
  { cat: 'PLL (2-look)', name: 'Ua-perm', alg: "R U' R U R U R U' R' U' R2", note: 'Hoán vị 3 cạnh.' },
  { cat: 'PLL (2-look)', name: 'Ub-perm', alg: "R2 U R U R' U' R' U' R' U R'", note: 'Chiều ngược của Ua.' },
  { cat: 'PLL (2-look)', name: 'H-perm', alg: 'M2 U M2 U2 M2 U M2', note: 'Đổi chéo 2 cặp cạnh đối diện.' },
  { cat: 'PLL (2-look)', name: 'Z-perm', alg: "M2 U M2 U M' U2 M2 U2 M' U2", note: 'Đổi chéo 2 cặp cạnh kề.' },

  // Full PLL favourites
  { cat: 'PLL', name: 'T-perm', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", note: 'Hoán vị 2 góc + 2 cạnh.' },
  { cat: 'PLL', name: 'Y-perm', alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'", note: 'Case chéo góc, dùng nhiều trong 2-look PLL.' }
];
