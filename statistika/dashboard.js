const $ = s => document.querySelector(s);
const grid = $('.grid'), form = $('form'), report = $('section');
let password = '', busy = false;
function add(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}
function card(title) {
  const box = add(grid,'article','');
  add(box,'h2',title);
  return box;
}
function line(box,name,value,ratio) {
  const row = add(box,'div','');
  row.className = 'line';
  add(row,'span',name);
  add(row,'span',value);
  if (ratio > 0) add(box,'meter','').value = ratio;
}
function render(rows) {
  grid.replaceChildren();
  const events = name => rows.filter(r=>r[0]===name);
  for (const [path,title] of [['/info','Входна страница'],['/viktorvasilev','Представяне']]) {
    const box=card(title);
    const row=events('$pageview').find(r=>r[1]===path);
    add(box,'small',path);
    add(box,'b',row?.[4] ?? 0);
    line(box,'Уникални браузъри','');
    line(box,'Преглеждания',row?.[3] ?? 0);
  }
  const registrations=card('Регистрации');
  for(const [name,label] of [['signup_started','Започнати'],['signup_attempted','Опити за изпращане'],['signup_confirmed','Потвърдени']])
    line(registrations,label,events(name)[0]?.[3] ?? 0);
  const scroll=card('Достигната част от представянето');
  const viewers=events('$pageview').find(r=>r[1]==='/viktorvasilev')?.[4];
  for(const n of [25,50,75,90]){
    const count=events('scroll_depth').find(r=>Number(r[2])===n)?.[4] ?? 0;
    line(scroll,n+'%',count+' браузъра',viewers ? count/viewers : 0);
  }
  const videos=card('Видеа');
  add(videos,'small','Стартирания / достигания до края');
  const titles=new Set([...events('video_started'),...events('video_ended')].map(r=>r[2]));
  for(const title of titles) line(videos,title,['video_started','video_ended'].map(e=>events(e).find(r=>r[2]===title)?.[3] ?? 0).join(' / '));
  if(!titles.size) add(videos,'p','Няма отчетени гледания.');
  const clicks=card('Кликове по бутони');
  const labels={order_open:'Отваряне на поръчка',order_submit:'Изпращане на поръчка',quiz_next:'Продължи',quiz_back:'Назад',quiz_submit:'Изпращане на запитване',banner_next:'Следващ банер',banner_previous:'Предишен банер',banner_select:'Избор на банер'};
  const controls=events('control_clicked').sort((a,b)=>b[3]-a[3]);
  for(const r of controls) line(clicks,labels[r[2]] || r[2],r[3],r[3]/controls[0][3]);
  if(!controls.length) add(clicks,'p','Няма отчетени кликове.');
}
async function update(){
  if(!password || busy) return;
  busy=true;
  $('select').disabled=$('#refresh').disabled=$('form button').disabled=true;
  const status=$('[role=status]'), alert=$('[role=alert]');
  status.textContent=alert.textContent='Зареждане…';
  grid.replaceChildren();
  try{
    const response=await fetch('/api/statistika?days='+$('select').value,{headers:{Authorization:'Bearer '+password},cache:'no-store',signal:AbortSignal.timeout(25000)});
    if(response.status===401){password='';report.hidden=$('#logout').hidden=true;form.hidden=false;alert.textContent='Невалидна парола.';return;}
    if(response.status===503) throw Error('setup');
    if(!response.ok) throw Error();
    const {rows}=await response.json();
    render(rows);
    status.textContent=(rows.length?'Обновено в '+new Date().toLocaleTimeString('bg-BG'):'Няма отчетени събития за периода.')+' · Обновяване на всеки 5 минути';
  }catch(e){
    if(report.hidden && e.message!=='setup'){alert.textContent='Грешка при зареждане. Опитай отново.';return;}
    status.textContent=e.message==='setup'?'Връзката с PostHog очаква ключ за четене.':'Данните временно не са достъпни. Опитай отново.';
  }finally{busy=false;$('select').disabled=$('#refresh').disabled=$('form button').disabled=false;}
  form.hidden=true;report.hidden=$('#logout').hidden=false;
}
form.onsubmit=e=>{e.preventDefault();password=$('#pass').value.trim();$('#pass').value='';update()};
$('#logout').onclick=()=>location.reload();
$('#refresh').onclick=$('select').onchange=update;
setInterval(()=>{if(!document.hidden&&!report.hidden)update()},300000);
