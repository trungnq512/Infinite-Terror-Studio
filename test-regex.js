const txt = "Trần Vũ (squad_1) chạy. Còn [Lý Nhược](squad_2) thì đi. [npc_1](npc_1) thì đứng.";
let t = txt.replace(/\[([^\]]+)\]\((?:squad|world|npc|native)[a-zA-Z0-9_-]+\)/gi, '$1');
t = t.replace(/\s*\((?:squad|world|npc|native)[_a-zA-Z0-9-]+\)/gi, '');
console.log(t);
