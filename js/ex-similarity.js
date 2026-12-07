// Ähnlichkeit von Übungen (Stufe A: Regeln + Textvergleich, kostenlos, läuft im Browser und in Node).
// Gleiche Sportart und gleicher Abschnitt sind Voraussetzung. Der Ablauf (Beschreibung) zählt am meisten,
// der Name nur schwach. Ähnliche Übungen mit anderem Ablauf bleiben bewusst unter der Doppelungs-Schwelle.
(function(root){
  var W={desc:.40,tags:.20,players:.15,diagram:.15,name:.10};
  var T_WARN=55;   // ab hier Warnung beim Einreichen
  var T_DUP=80;    // ab hier Freigabe-Liste für den Admin
  var T_RELATED=35;// ab hier „Ähnliche Übungen“ im Katalog
  var STOP=('und oder der die das den dem des ein eine einen einem einer eines ist sind wird werden wurde nicht auch mit von vom zum zur zu im in am an auf aus bei nach vor ueber um als wenn dann sich sie er es wir ihr ihre ihren ihrem ihrer sein seine seinen so wie noch nur kann koennen soll sollen muss muessen jede jeder jedes jeden je pro dabei danach davor dort hier dieser diese dieses diesen beim vom durch fuer gegen ohne bis wieder immer mehr weitere weiteren zwei drei vier fuenf'
  ).split(' ');
  var STOPSET={};STOP.forEach(function(w){STOPSET[w]=1;});

  function fold(s){
    return String(s||'').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
  }
  // einfache Wortstämme: erste 5 Zeichen, damit „Passspiel/Passspiele“ oder „Gegner/Gegnern“ zusammenfallen
  function stems(text){
    var out=[];
    fold(text).split(/[^a-z0-9]+/).forEach(function(w){
      if(w.length<3||STOPSET[w])return;
      out.push(w.slice(0,5));
    });
    return out;
  }
  function grams(text){
    var s=stems(text),out=s.slice();
    for(var i=0;i<s.length-1;i++)out.push(s[i]+'_'+s[i+1]);
    return out;
  }
  function vec(list,idf){
    var v={};
    list.forEach(function(g){v[g]=(v[g]||0)+(idf&&idf[g]!=null?idf[g]:1);});
    return v;
  }
  function cosine(a,b){
    var dot=0,na=0,nb=0,k;
    for(k in a){na+=a[k]*a[k];if(b[k])dot+=a[k]*b[k];}
    for(k in b)nb+=b[k]*b[k];
    return na&&nb?dot/Math.sqrt(na*nb):0;
  }
  function jaccard(a,b){
    if(!a.length&&!b.length)return null;
    var sa={},i,inter=0;a.forEach(function(x){sa[x]=1;});
    var sb={};b.forEach(function(x){sb[x]=1;});
    for(i in sa)if(sb[i])inter++;
    var uni=Object.keys(sa).length+Object.keys(sb).length-inter;
    return uni?inter/uni:null;
  }
  function nums(p){var m=String(p||'').match(/\d+/g);return m?m.map(Number):[];}
  function playersSim(a,b){
    var x=nums(a),y=nums(b);
    if(!x.length||!y.length)return null;
    // „4v2“, „6-12“ usw.: Zahlen paarweise vergleichen (kleiner/größer)
    var n=Math.max(x.length,y.length),s=0;
    for(var i=0;i<n;i++){
      var p=x[i],q=y[i];
      if(p==null||q==null){s+=0;continue;}
      s+=(p===q)?1:Math.min(p,q)/Math.max(p,q)*0.6;
    }
    return s/n;
  }
  function objCounts(objs){
    var c={};
    (objs||[]).forEach(function(o){
      if(!o||!o.type)return;
      var k=o.type==='player'?'player:'+(o.color||''):o.type;
      c[k]=(c[k]||0)+1;
    });
    return c;
  }
  function diagramSim(a,b){
    var oa=a.canvasObjects||[],ob=b.canvasObjects||[];
    if(!oa.length||!ob.length)return null;
    var s=cosine(objCounts(oa),objCounts(ob));
    if(a.fieldType&&b.fieldType&&a.fieldType!==b.fieldType)s*=0.7;
    return s;
  }
  function tagList(e){
    var t=e.tags||[];
    if(root.TagCanon&&root.TagCanon.normList)t=root.TagCanon.normList(t);
    return t.map(function(x){return String(x).toUpperCase();});
  }

  // idf über den Katalog: seltene Wörter („Überzahlwechsel“) zählen mehr als häufige („Pass“, „Ball“)
  function buildIdf(pool){
    var df={},n=pool.length||1;
    pool.forEach(function(e){
      var seen={};
      grams(e.desc||e.description||'').forEach(function(g){if(!seen[g]){seen[g]=1;df[g]=(df[g]||0)+1;}});
    });
    var idf={};
    for(var g in df)idf[g]=Math.log(1+n/df[g])*(g.indexOf('_')>0?0.5:1);
    return {idf:idf,n:n};
  }

  function compare(a,b,ctx){
    var idf=ctx&&ctx.idf?ctx.idf.idf:null;
    var da=a.desc||a.description||'',db=b.desc||b.description||'';
    var parts={};
    parts.desc=(da.trim().length>=20&&db.trim().length>=20)?cosine(vec(grams(da),idf),vec(grams(db),idf)):null;
    parts.tags=jaccard(tagList(a),tagList(b));
    parts.players=playersSim(a.players,b.players);
    parts.diagram=diagramSim(a,b);
    var nj=jaccard(stems(a.name),stems(b.name));
    parts.name=nj;
    var sum=0,wsum=0,k;
    for(k in W){if(parts[k]!=null){sum+=W[k]*parts[k];wsum+=W[k];}}
    var score=wsum?sum/wsum:0;
    // gleiche Eckdaten, aber anderer Ablauf: nie als Doppelung zählen
    if(parts.desc!=null&&parts.desc<0.35)score=Math.min(score,0.7);
    // wenige Vergleichspunkte (z. B. nur Name+Tags): vorsichtiger
    if(wsum<0.5)score*=0.8;
    return {score:Math.round(score*100),parts:parts};
  }

  function sameScope(a,b){
    return (a.sport||'fussball')===(b.sport||'fussball')&&Number(a.section)===Number(b.section);
  }
  function findSimilar(ex,pool,o){
    o=o||{};
    var cand=pool.filter(function(e){
      return String(e.id)!==String(ex.id)&&(!o.excludeIds||o.excludeIds.indexOf(String(e.id))<0)&&sameScope(ex,e)&&(e.status==='approved'||!e.status);
    });
    var ctx={idf:buildIdf(cand.concat([ex]))};
    var res=cand.map(function(e){var r=compare(ex,e,ctx);return {ex:e,score:r.score,parts:r.parts};})
      .filter(function(r){return r.score>=(o.min!=null?o.min:T_WARN)&&(o.max==null||r.score<o.max);})
      .sort(function(a,b){return b.score-a.score;});
    return res.slice(0,o.limit||3);
  }
  // Alle Paare ab Schwelle (einmalige Aufräum-Liste)
  function findPairs(pool,min){
    var groups={},out=[];
    pool.filter(function(e){return e.status==='approved'||!e.status;}).forEach(function(e){
      var k=(e.sport||'fussball')+'|'+e.section;(groups[k]=groups[k]||[]).push(e);
    });
    Object.keys(groups).forEach(function(k){
      var g=groups[k],ctx={idf:buildIdf(g)};
      for(var i=0;i<g.length;i++)for(var j=i+1;j<g.length;j++){
        var r=compare(g[i],g[j],ctx);
        if(r.score>=(min||T_DUP))out.push({a:g[i],b:g[j],score:r.score,parts:r.parts});
      }
    });
    return out.sort(function(x,y){return y.score-x.score;});
  }

  var api={compare:compare,findSimilar:findSimilar,findPairs:findPairs,T_WARN:T_WARN,T_DUP:T_DUP,T_RELATED:T_RELATED};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ExSim=api;
})(typeof window!=='undefined'?window:globalThis);
