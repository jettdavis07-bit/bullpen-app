/** The accounting models: what holds for all of them, and their numbers against our own statements or a sum worked out here. */
import { models as addBacks } from '~/content/models/acct/add-backs';
import { models as days } from '~/content/models/acct/days';
import { models as oldLoss } from '~/content/models/acct/old-loss';
import { models as oneYear } from '~/content/models/acct/one-year';
import { models as sweep } from '~/content/models/acct/sweep';
import { models as waterfall } from '~/content/models/acct/waterfall';
import { holds } from './_all';

holds([...oneYear, ...days, ...waterfall, ...sweep, ...oldLoss, ...addBacks]);
