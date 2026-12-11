import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/factories';

const app = buildTestApp();

function searchBy(field: 'name' | 'venue', text: string) {
  return request(app)
    .get('/api/events/search')
    .query({ [field]: text })
    .set('Authorization', bearerFor('USER'));
}

function namesIn(response: request.Response): string[] {
  return response.body.map((event: { name: string }) => event.name).sort();
}

describe('search treats % _ and \\ as ordinary characters, not as pattern wildcards', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('matches a literal percent sign and nothing else', async () => {
    await insertEvent({ name: '100% Rock Night' });
    await insertEvent({ name: 'Rock Night' });

    const response = await searchBy('name', '%');

    expect(namesIn(response)).toEqual(['100% Rock Night']);
  });

  it('matches a literal underscore and nothing else', async () => {
    await insertEvent({ name: 'Open_Air' });
    await insertEvent({ name: 'OpenXAir' });

    const response = await searchBy('name', 'Open_Air');

    expect(namesIn(response)).toEqual(['Open_Air']);
  });

  it('matches a literal backslash', async () => {
    await insertEvent({ name: 'AC\\DC Tribute' });
    await insertEvent({ name: 'ACDC Tribute' });

    const response = await searchBy('name', 'AC\\DC');

    expect(namesIn(response)).toEqual(['AC\\DC Tribute']);
  });

  it('applies the same rule to the venue filter', async () => {
    await insertEvent({ name: 'Match', venue: '50% Hall' });
    await insertEvent({ name: 'Other', venue: 'Town Hall' });

    const response = await searchBy('venue', '%');

    expect(namesIn(response)).toEqual(['Match']);
  });

  it('still finds ordinary text by part of the name, ignoring case', async () => {
    await insertEvent({ name: 'Summer Rock Fest' });
    await insertEvent({ name: 'Jazz Evening' });

    const response = await searchBy('name', 'rock');

    expect(namesIn(response)).toEqual(['Summer Rock Fest']);
  });
});
