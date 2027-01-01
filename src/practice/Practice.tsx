/** Everything there is to practice, by topic. Reading this page is optional: the first screen picks for you. */
import { useMemo, useState } from 'preact/hooks';
import { catalog, me, mindSource } from '~/core/app';
import { many, uncap } from '~/core/fmt';
import { readiness, topicStrength } from '~/core/mastery';
import { canPractice, nextSkill } from '~/core/planner';
import { go } from '~/core/router';
import { ALL_SKILLS, skill, slug, TOPICS, type SkillId, type Topic } from '~/core/skills';
import { Button, Switch } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useSource, useTitle } from '~/ui/hooks';
import { startSession } from './run';
import { Cells, StandingWord } from './Standing';

export function Practice() {
  const mind = useSource(mindSource), settings = useSource(me), [query, find] = useState(''), q = query.trim().toLowerCase();
  const counts = useMemo(() => { const by = new Map<SkillId, number>(); for (const c of catalog()) by.set(c.skills[0], (by.get(c.skills[0]) ?? 0) + 1); return by; }, []);
  const r = readiness(mind, settings.also), best = (r.known ? r.gains.find((g) => counts.get(g.id) && canPractice(mind, g.id))?.id : undefined) ?? nextSkill(mind, settings.also);
  useTitle('Practice');
  const matches = (t: Topic) => ALL_SKILLS.filter((s) => s.topic === t.id && counts.get(s.id) && (!q || `${s.name} ${s.can} ${t.name}`.toLowerCase().includes(q)));
  const shown = TOPICS.map((t) => ({ t, skills: matches(t) })).filter((x) => x.skills.length);
  return (
    <div class="page">
      <header class="page-head">
        <h1>Practice</h1>
        <div class="page-tools"><label class="vh" for="find">Find a topic</label><input id="find" class="input" type="search" placeholder="Find a topic" value={query} onInput={(e) => find(e.currentTarget.value)} /></div>
      </header>
      {!q && counts.get(best) && <p class="lead">Most useful right now: <button type="button" class="link" onClick={() => go('skill', slug(best))}>{skill(best).name}</button>. Want the teaching first? <button type="button" class="link" onClick={() => go('lesson')}>See the lessons</button>. Not sure what a word means? <button type="button" class="link" onClick={() => go('words')}>Look it up</button>.</p>}
      <div class="topics">
        {shown.map(({ t, skills }) => {
          const s = topicStrength(mind, t.id);
          return (
            <section key={t.id} aria-labelledby={`t-${t.id}`}>
              <div class="topic-head">
                <div><h2 id={`t-${t.id}`}>{t.name}</h2><p>{t.blurb}</p></div>
                <Button size="s" onClick={() => { if (!startSession({ only: { topic: t.id }, title: t.name, back: 'practice' })) toast('Nothing here to practice yet.'); }}>Practice {uncap(t.name)}</Button>
              </div>
              {t.optional && <Switch label={`Count ${uncap(t.name)} toward how ready I am`} note={t.id === 'energy' ? 'Turn this on if you are interviewing with an energy group.' : 'Turn this on if you are interviewing with a startup or a venture fund.'} checked={settings.also.includes(t.id)} onChange={(on) => me.set({ also: on ? [...settings.also, t.id] : settings.also.filter((x) => x !== t.id) })} />}
              <ul class="skill-rows">
                {skills.map((k) => (
                  <li key={k.id}>
                    <button type="button" class="skill-row" onClick={() => go('skill', slug(k.id))}>
                      <span><strong>{k.name}</strong><small>{k.can}</small></span>
                      <StandingWord of={mind.skills.get(k.id)!} />
                      <Cells of={mind.skills.get(k.id)!} />
                    </button>
                  </li>
                ))}
              </ul>
              <p class="vh">{many(s.tried, 'skill')} tried of {s.of}</p>
            </section>
          );
        })}
        {!shown.length && <p class="soft">Nothing matches “{query}”. Try a shorter word, like “debt” or “tax”.</p>}
      </div>
    </div>
  );
}
