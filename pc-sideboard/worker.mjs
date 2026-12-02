import {planPosition} from './planner.mjs';
import {setupPreference} from './setup-preference.mjs';

const profile = fetch(new URL('./mkjl-setups.json', import.meta.url))
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);

self.onmessage = async ({data:{state, id}}) => {
  try {
    const preference = setupPreference(state, (await profile)?.counts);
    const plan = await planPosition(state, partial => self.postMessage({id, plan:partial, done:false}), preference?.score);
    if (preference && plan.steps.length) plan.setupMatches = preference.match(plan.steps);
    self.postMessage({id, plan, done:true});
  } catch {
    self.postMessage({id, plan:{kind:'error',steps:[]}, done:true});
  }
};
