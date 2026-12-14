import './core/base.css';
import '../gen/theme.css';
import '../theme/theme.css';
import './core/motion.css';
import './core/stories.css';
import './core/lock.css';
import './core/debug.css';
import './album/album.css';
import lock from '../gen/lock.json';
import type { LockCopy } from './core/types';
import { boot } from './core/boot';
import { render } from './album/app';

void boot(lock as LockCopy, render);
