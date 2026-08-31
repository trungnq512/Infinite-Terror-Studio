let rawText = "Trần Vũ [squad_1] đã đi. Còn [Alice](world_1_2) thì sao? [squad_2]";
rawText = rawText.replace(/\[([^\]]+)\]\((?:squad|world|npc|native)[_a-zA-Z0-9-]+\)/gi, '$1'); 
rawText = rawText.replace(/\s*[\[\(](?:squad|world|npc|native)[_a-zA-Z0-9-]+[\]\)]/gi, '');
console.log(rawText);
