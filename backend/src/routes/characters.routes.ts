import { Router } from 'express';
import type { CharactersResponse } from '@obp/shared';
import { getRequiredWins, listCharacters } from '@obp/shared';

export const charactersRouter = Router();

charactersRouter.get('/characters', (_req, res) => {
  const body: CharactersResponse = {
    characters: listCharacters().map((character) => ({
      character,
      requiredWins: getRequiredWins(character.id) ?? 0,
    })),
  };
  res.json(body);
});
