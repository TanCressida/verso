import { serveAll } from '../_shared/verso.ts';
import { spec as defineWord } from '../define-word/index.ts';
import { spec as testWord } from '../test-word/index.ts';
import { spec as resumeReading } from '../resume-reading/index.ts';
import { spec as recommend } from '../recommend/index.ts';

serveAll({ 'define-word': defineWord, 'test-word': testWord, 'resume-reading': resumeReading, recommend });
