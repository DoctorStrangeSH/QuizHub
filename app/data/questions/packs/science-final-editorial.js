import { notesA, revisionsA } from './science-final-01.js';
import { notesB, revisionsB } from './science-final-02.js';
import { notesC, revisionsC } from './science-final-03.js';
import { notesD, revisionsD } from './science-final-04.js';
import { notesE, revisionsE } from './science-final-05.js';
import { notesF, revisionsF } from './science-final-06.js';

export const finalScienceExplanations = Object.freeze({ ...notesA, ...notesB, ...notesC, ...notesD, ...notesE, ...notesF });
export const finalScienceRevisions = Object.freeze({ ...revisionsA, ...revisionsB, ...revisionsC, ...revisionsD, ...revisionsE, ...revisionsF });
