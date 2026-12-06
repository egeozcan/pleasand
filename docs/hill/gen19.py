import os
import json,sys,statistics as st
R=sys.argv[1] if len(sys.argv)>1 else "26"
L=lambda f:json.load(open(f))
def k(n): return f"{n:,.0f}" if isinstance(n,(int,float)) else str(n)
out=[]
# geometry
out.append("| seed (g16-*.txt, the h25 window) | stage cells: step, crown, rise 1, 2, 3, 4 | cells: stone, turf, ladder, door | summit (rows) | mending check: cells, unreachable |\n|---|---|---|---|---|")
for s in (3,11):
  d=L(f"g16-{s}.txt"); c=d["cells"]
  out.append(f"| {s} | {' · '.join(str(x[1]) for x in d['stages'])} | {c['stone']}, {c['turf']}, {c['ladder']}, {c['door']} | {d['summit']} | {d['mend']['cells']}, {sum(d['mend']['bad'].values())} |")
out.append("")
# hill runs
out.append("| h"+R+"-*.txt, 300,000 ticks | seed 3 | seed 7 | seed 11 |\n|---|---|---|---|")
rows={}
D={s:L(f"h{R}-{s}.txt") for s in (3,7,11)}
def safe(f,d):
  if d.get('P') is None and 'terr' not in d and 'ruin' not in d: return "no hill"
  try: return f(d)
  except (KeyError,TypeError,IndexError,ZeroDivisionError): return "-"
def row(name,f): out.append(f"| {name} | "+" | ".join(safe(f,D[s]) for s in (3,7,11))+" |")
row("window: rises room (R), columns", lambda d: f"{d['P']['R']}, {d['P']['W']}")
out.append("| idea had | "+" | ".join(k(D[s]['H'].get('knowT')) for s in (3,7,11))+" |")
out.append("| windows refused: village can't walk there (who could walk to heap, to ladder foot, of) | "+" | ".join(f"{D[s]['H'].get('heapFar',0)} ({D[s]['H']['walkCk'][2]}, {D[s]['H']['walkCk'][3]}, of {D[s]['H']['walkCk'][1]})" if D[s]['H'].get('walkCk') else "0" for s in (3,7,11))+" |")
def stg(d):
  r=[x[1] for x in d['H']['log'] if x[0].startswith('stage') and x[0].endswith('done')]
  return " · ".join(k(t) for t in r)
row("stages done at (step · crown · rises)", stg)
row("summit, rows over the gate floor", lambda d: str(d['end']['sum']))
MN={1:"sand",7:"stone",9:"plant",23:"seed",24:"flower",2:"water",55:"turf"}
row("last rise refused for (what stood there, row over the gate floor)", lambda d: d['H'].get('riseNo','not refused')+(f" ({MN.get(d['H']['riseAt'][2],d['H']['riseAt'][2])}, row {d['H']['riseAt'][3]})" if d['H'].get('riseAt') and str(d['H'].get('riseNo','')).startswith('full0') else ""))
row("cells given up: short, walk", lambda d: f"{d['fail'].get('short',0)}, {d['fail'].get('walk',0)}")
row("stone the hill laid (`use.rubble`)", lambda d: k(d['H']['use']['rubble']))
row("heap stone to other sites (`heapTo`)", lambda d: k(sum(d['H']['heapTo'].values())))
row("rubble left in the heap", lambda d: k(d['end']['rubble']))
row("heap moved", lambda d: str(sum(1 for x in d['H']['log'] if x[0]=='heap moved')))
row("dugouts planned, done, lived in (most at once)", lambda d: "{planned}, {done}, {lived} ({maxLived})".format(**d['H']['dug']))
row("look-outs: to the summit, got up; to a tower", lambda d: "{sent}, {up}; {tower}".format(**d['H']['look']))
row("rolls: sent up to roll, never got up, rolled, rolled on from a ledge, reached the ground, stunned", lambda d: "{sent}, {lost}, {started}, {ledges}, {ground}, {stun}".format(**dict({'lost': 0}, **d['H']['roll'])))
row("sods greened; flowers grown, picked for a rise; sods spread", lambda d: "{greened}; {flowers}, {picked}; {spread}".format(**dict({'picked': 0}, **d['H']['turf'])))
row("at 300,000: green sods, raw sods, flowers on the hill", lambda d: "{green}, {raw}, {flowers}".format(**d['life']))
row("nights in the hall (people)", lambda d: f"{d['H']['under']['naps']} ({len(d['H']['under']['who'])})")
row("hauls that failed: reachable, unreachable; spots refused in a move", lambda d: f"{sum(1 for f in d['H']['haulFails'] if f[4]=='reachable')}, {sum(1 for f in d['H']['haulFails'] if f[4]!='reachable')}; {d['H']['heapRefused']}")
def lf(d):
  l=d.get('ladfire')
  if not l: return 'not run (a stage still going)'
  return f"{l['rungs']} rungs, {l['sods']} sods: " + (f"mended in {k(l['mendedAt'])}" if 'mendedAt' in l else f"not mended in {k(l['mend'][-1]['t'])}")
row("ladder fire, after the terrace test", lf)
row("wood fetched for the hill: sent to chop, came", lambda d: f"{d['H'].get('woodChop',0)}, {d['H'].get('woodIn',0)}")
row("hungry kept off hill work; look-outs come down hungry", lambda d: f"{d['H'].get('fedNo',0)}, {d['H']['look'].get('down',0)}")
row("deaths", lambda d: str(d['dead']))
def gw(d):
  W=d['M']['won']; return f"{sum(1 for w in W if w[2])} / {len(W)}: " + ", ".join(w[0]+("" if w[2] else " (open)") for w in W)
out.append("| great works done / begun | "+" | ".join(gw(D[s]) for s in (3,7,11))+" |")
row("ticks new hill work held back for a great work short of hands", lambda d: k(d['H'].get('wsT',0)))
row("stones let go past the heap's 150, not counted (cap)", lambda d: k(d['H'].get('capped',0)))
row("ceded cells kept out of a stage: when planned, when done", lambda d: f"{d['H'].get('cedPlan',0)}, {d['H'].get('cedSkip',0)}")
row("plants and seeds cleared off the ground step for a rise", lambda d: str(d['H']['turf'].get('pickedGround',0)))
row("homes lived in, sampled every 600 ticks: dugouts (samples, somebody in, window lit), other houses (samples, somebody in)", lambda d: (lambda o: f"{o['dug'][0]}, {o['dug'][1]}, {o['dug'][2]}; {o['house'][0]}, {o['house'][1]}")(d['H'].get('occ',{'dug':[0,0,0],'house':[0,0]})))
row("a stage due and nobody with 3 wood: chop errands", lambda d: str(d['H'].get('stageChop',0)))
def crownT(d):
  c=[x[1] for x in d['H']['log'] if x[0]=='stage 2 done']
  return c[0] if c else None
def rate(d):
  r=d['H']['roll']; c=crownT(d)
  return f"{r['started']} in {k(300000-c)} ticks = {r['started']*10000/(300000-c):.2f} per 10,000" if c else "no crown"
row("rolls since the crown was done (rolls started, any way up)", rate)
def tripsOk(d):
  e=d['H']['roll']['end']; n=sum(e.values()); return f"{e.get('rolled',0)} of {n} = {100*e.get('rolled',0)/n:.0f}%" if n else "none"
row("`hillroll` trips that ended in a roll", tripsOk)
row("hill look-outs: sent, got up (looked), then rolled; other ends", lambda d: f"{d['H']['look']['sent']}, {d['H']['look']['up']}, {d['H']['roll'].get('fromLook',0)}; " + (", ".join(f"{x} {v}" for x,v in d['H']['look'].get('end',{}).items() if x!='looked') or "none"))
row("tasks put over a live roll or look-out trip (setter trap)", lambda d: (", ".join(f"{v}: {x.split('|')[0]}" for x,v in d['H'].get('trap',{}).items()) or "none"))
row("terrace field: people sent to it by the hill", lambda d: str(d['H']['terr'].get('sent',0)))
def rooms(d):
  r=d['H'].get('rooms') or []
  if not r: return "-"
  l=r[-1]; lived=[x for x in r if x[1]>0]; lit=[x for x in lived if x[2]>0]
  return f"{l[1]} dugouts lived in, granary {l[3]} sheaves, {l[4]} hall nights; a window lit in {len(lit)} of {len(lived)} samples with a dugout lived in"
row("hill rooms in use at 300,000", rooms)
row("granary: trips, sheaves reaped, peak; hungry fed from it (of them, nearer than their own far meal), sheaves eaten", lambda d: "{trips}, {reaped}, {max}; {fed} ({n}), {eaten}".format(n=d['H']['gran'].get('nearer',0), **d['H']['gran']))
row("dugouts done; with a window; windows not placed", lambda d: f"{d['H']['dug']['done']}; {d['H']['dug']['done']-d['H'].get('winNo',0)}; {d['H'].get('winNo',0)}")
row("raw sods greened by water (of all greened)", lambda d: f"{d['H']['turf'].get('greenWet',0)} ({d['H']['turf']['greened']})")
row("terrace field planned by the hill; no plot, nobody could reach it", lambda d: f"{d['H']['terr'].get('own',0)}; {d['H']['terr'].get('noPlot',0)}, {d['H']['terr'].get('noReach',0)}")
row("rise level cells with loose stuff, dug by the rise", lambda d: str(d['H'].get('riseDig',0)))
row("hill `navFind` calls, total ms; `mSpoil` calls, false", lambda d: f"{k(d['H']['nav'][0])}, {k(d['H']['nav'][1])}; {k(d['H']['spoil'][0])}, {k(d['H']['spoil'][1])}")
row("wood: stale chop errands cleared; no tree within 400 columns", lambda d: f"{d['H'].get('woodStale',0)}; {d['H'].get('chopNone',0)}")
out.append("")
# master envelope
def met(f):
  M=L(f)["M"]
  won=[w for w in M['won'] if w[2]]
  return dict(wk=[w[0] for w in won],houses=M['house'][0],storeys=M['storey'][0],homeless=M['homelessT'],idle=M['idleT'],hungry=M['hungryT'],wd=len(won),wn=len(M['won']),wt=st.mean([w[2]-w[1] for w in won]) if won else None,reno=M['renoDone'])
NUD=(20400,25200,30000,35400,40200,45000,50400)
def rng(v): return f"{k(min(v))}–{k(max(v))}"
out.append("| seed: runs (hill: h"+R+", hp"+R+"p*; master: m13, m13p*), each un-nudged + 7 nudges | homes | hungry ticks | great works done | done, sorted | begun |\n|---|---|---|---|---|---|")
for s in (3,7,11):
  for nm,fs in (("hill",[f"h{R}-{s}.txt"]+[f"hp{R}p{p}-{s}.txt" for p in NUD]),)+((("hill, heap capped at 150 (round 29)",[f"h29-{s}.txt"]+[f"hp29p{p}-{s}.txt" for p in NUD]),) if R!="29" else ())+(("master",[f"m13-{s}.txt"]+[f"m13p{p}-{s}.txt" for p in NUD]),):
    ms=[met(f) for f in fs]
    wd=[m['wd'] for m in ms]
    out.append(f"| {s}: {nm} | {', '.join(str(m['houses']+m['storeys']) for m in ms)} | {rng([m['hungry'] for m in ms])} | {', '.join(map(str,wd))} | {' '.join(map(str,sorted(wd)))} (mean {st.mean(wd):.1f}) | {', '.join(str(m['wn']) for m in ms)} |")
out.append("")
# one screen
out.append("| seed (o"+R+", om13) | heap | houses: hill, master | storeys: hill, master | homeless: hill, master | hungry: hill, master | renovations: hill, master |\n|---|---|---|---|---|---|---|")
for s in (3,7,11):
  o=L(f"o{R}-{s}.txt"); m=L(f"om13-{s}.txt")["M"]; M=o["M"]
  hp=("a count only, " if o['end']['rubble'] else "none, ")+("idea had" if o['H'].get('knowT') else "idea not had")
  out.append(f"| {s} | {hp} | {M['house'][0]}, {m['house'][0]} | {M['storey'][0]}, {m['storey'][0]} | {k(M['homelessT'])}, {k(m['homelessT'])} | {k(M['hungryT'])}, {k(m['hungryT'])} | {M['renoDone']}, {m['renoDone']} |")
out.append("")
# rolls
out.append("| roll (r13-*.txt, r13s-11.txt) | landings (column, rows over the gate floor) | largest drop | stunned |\n|---|---|---|---|")
for s in (3,11):
  r=L(f"r13-{s}.txt")["res"][0]
  out.append(f"| summit, seed {s}, `ivx` 0.9 | {' → '.join(f'({a:g}, {b})' for a,b in r['land'])} | {r['maxDrop']} | {'no' if r['maxStun']==0 else 'yes'} |")
r=L("r13s-11.txt")["res"]
for v in (0.3,0.6,0.9):
  xs=[q for q in r if q['v0']==v]
  out.append(f"| one ledge's inner sod, seed 11, `ivx` {v} | " + ("stops on the ledge (all 4 levels)" if all(not q['land'] for q in xs) else "; ".join(f"level {q['level']} → ({q['land'][0][0]:g}, {q['land'][0][1]})" for q in xs)) + f" | - | {'no' if all(q['maxStun']==0 for q in xs) else 'yes'} |")
out.append("")
out.append("| burn (b"+R+"-*.txt), once the hill is up | lit at (column, row) | sods burnt in 400 ticks | hill cells wrong after | sand out behind the hill, before → after | mended |\n|---|---|---|---|---|---|")
for s in (3,7,11):
  b=L(f"b{R}-{s}.txt").get("burn")
  if not b: out.append(f"| seed {s} | not run: the hill was not up | - | - | - | - |"); continue
  if not b.get("lit"): out.append(f"| seed {s} | not lit: no face sod with air beside it | - | - | - | - |"); continue
  out.append(f"| seed {s} | ({b['lit'][0]}, {b['lit'][1]}) | {b['t400']['burnt']} | {max([b['t400']['bad']]+[m['bad'] for m in b['mend']])} | {b['before']['sandOut']} → {b['t400']['sandOut']} | " + (f"in {k(b['mendedAt'])} ticks" if b.get('mendedAt') else f"not in {k(b['mend'][-1]['t']+400)}") + " |")
out.append("")
def spread(d):
  s=d.get('spread')
  if not s: return "not run"
  if s.get('err'): return s['err']
  w=s['watch']; return f"{w[-1]['sods']} sods, the last {w[-1]['far']} along, lowest aux {w[-1]['minAux']} at {k(w[-1]['t'])} (same from {k(next(x['t'] for x in w if x['sods']==w[-1]['sods']))})"
out.append("| end-of-run tests (h"+R+"-*.txt) | seed 3 | seed 7 | seed 11 |\n|---|---|---|---|")
def terr(d):
  t=d.get('terr')
  if not t: return "not run (no crown)"
  if t.get('plot',1) is None: return "no plot"
  w=t['watch'][-1]; rm=d['H']['terr'].get('removed')
  if rm: return f"planned by the script, removed at {k(rm[0])} ({rm[4]}); wheat at {k(t.get('wheatAt')) if t.get('wheatAt') else 'never'}"
  return f"{'the village' + chr(39) + 's own' if t.get('natural') else 'planned by the script'}; wheat at {k(t.get('wheatAt'))}; {w['wheat']} wheat, {w['soil']} soil at {k(w['t'])}; hill site whole: {w['wholeOk']}"
row("terrace field (30,000 ticks)", terr)
def ru(d):
  r=d.get('ruin')
  if not r: return "not run"
  a=r['after']; return f"{r['cut']} of {r['cells']} cut; ruin: {a['ruin']}; dugouts {r['dugouts']} → {a['dugouts']}; homes pointing nowhere {a['homed']}"
row("ruin: 2/3 of the hill's cells lifted, 600 ticks", ru)
row("turf spread: 40 sand, one sod at aux 6, all wet, 36,000 ticks", spread)
def green(d):
  s=d.get('green')
  if not s: return "not run"
  if s.get('err'): return s['err']
  w=s['watch']; f=lambda i: next((x[0] for x in w if x[i]==12), None)
  return f"watered: all 12 green at {k(f(1)) if f(1) else 'never'} ({w[-1][1]} at {k(w[-1][0])}); dry: {k(f(2)) if f(2) else 'not all'} ({w[-1][2]} at {k(w[-1][0])})"
row("greening: 12 raw sods with water poured on, 12 dry, 18,000 ticks", green)
print("\n".join(out))
# one worked rise (rise15.txt)
r=L("rise15.txt"); P={}
for q in r['rows']:
  a=P.setdefault(q['part'],dict(v=q['v'],n=0,u0=99,u1=-99,r0=999,r1=-999,p0=1e9,p1=-1e9))
  a['n']+=q['n']; a['u0']=min(a['u0'],q['u0']); a['u1']=max(a['u1'],q['u1']); a['r0']=min(a['r0'],q['r0']); a['r1']=max(a['r1'],q['r1']); a['p0']=min(a['p0'],q['ph']); a['p1']=max(a['p1'],q['ph'])
print("")
print(f"| rise 1, seed 11 (rise15.txt): {r['entries']} entries | material | entries | columns c (u + 3) | rows over the gate floor | phases |\n|---|---|---|---|---|---|")
for n,a in sorted(P.items(), key=lambda x:(x[1]['p0'],x[1]['u0'])):
  ph=lambda v: f"{v:g}" if v>=1 else f"{v:.2f}"
  print(f"| {n} | {a['v']} | {a['n']} | {a['u0']}–{a['u1']} | {a['r0']}–{a['r1']} | {ph(a['p0'])}–{ph(a['p1'])} |")
print(f"\nPeak check: crown {r['crownW']} wide, `MINW` {r['MINW']}; a level 3 back from the crown would be {r['peakWidths'][0]} wide. Sky cap: seed 11's window ({r['Y1']}) has room for {r['capLevels']} levels; after R = {r['R']} rises the summit is at {r['topAfterR']} rows.")
# the finished hill on seed 11's h25 window (g16-11.txt), runs of the same row folded
pr=L("g16-11.txt")["prof"]; outp=[]; i=0
while i<len(pr):
  j=i
  while j+1<len(pr) and pr[j+1]==pr[i]: j+=1
  n=j-i+1
  if n>3: outp+= [pr[i].rstrip(), pr[i].rstrip(), f"   ⋮  ({n-3} more rows the same)", pr[j].rstrip()]
  else: outp+= [x.rstrip() for x in pr[i:j+1]]
  i=j+1
while outp and not outp[0].strip(): outp.pop(0)
print("\n```\n"+"\n".join(outp)+"\n```")
# the painted causeway (pa26-7.txt)
d=L(f"pa{R}-7.txt"); H=d['H']; M=d['M']
st=[x[1] for x in H['log'] if x[0].startswith('stage') and x[0].endswith('done')]
print(f"\n| seed 7, STONE painted across the pond's broken bridge (row 152, columns 560–595) at {k(d['paint']['t'])} | |\n|---|---|")
print(f"| cells painted | {d['paint']['cells']} |")
print(f"| idea had; walk check (could reach heap, ladder foot, of) | {k(H.get('knowT'))}; {H['walkCk'][2]}, {H['walkCk'][3]}, of {H['walkCk'][1]} |")
print(f"| stages done at | {' · '.join(k(t) for t in st) or 'none'} |")
print(f"| summit, rows | {d['end']['sum']} |")
print(f"| homes (houses + storeys); great works done / begun | {M['house'][0]+M['storey'][0]}; {sum(1 for w in M['won'] if w[2])} / {len(M['won'])} |")
print(f"| rolls | {H['roll']['started']} |")
