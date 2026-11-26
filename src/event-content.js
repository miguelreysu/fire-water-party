export const stages=[
 {id:'main',name:'Main stage',image:'/event/main-stage.webp',range:'23:00 — 04:00',sets:[['23:00 — 23:45','Afro'],['23:45 — 00:45','HVYKAL'],['00:45 — 02:00','Daks'],['02:00 — 04:00','Youssef']]},
 {id:'techno',name:'Techno stage',image:'/event/techno-stage.webp',range:'00:00 — closing',sets:[['00:00 — 01:15','Wiki b2b Dora'],['01:15 — 02:30','Omo'],['02:30 — closing','Afro']]},
 {id:'silent',name:'Silent disco stage',image:'/event/silent-disco-stage.webp',range:'00:00 — 03:00',sets:[['00:00 — 01:30','Andre'],['01:30 — 03:00','PIP3 b2b Beruka']]}
];
export function reviewSnapshot(photos,excluded){const pending=photos.filter(p=>!p.approved);return {approved:pending.filter(p=>!excluded.has(p.id)).map(p=>p.id),rejected:pending.filter(p=>excluded.has(p.id)).map(p=>p.id)}}
