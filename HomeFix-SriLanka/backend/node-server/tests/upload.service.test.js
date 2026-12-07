import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createUploadService } from '../src/services/upload.service.js';

const uploadId = '507f1f77bcf86cd799439001';
const photoUrl = `/api/uploads/${uploadId}`;
const storedFilename = '00000000-0000-0000-0000-000000000001.jpg';

function createService(providerCoordinates, providerDistrict = 'Colombo') {
  const request = {
    area: 'Colombo',
    categoryId: 'plumbing',
    status: 'OPEN',
    booking: null,
    location: { district: 'Colombo', coordinates: { latitude: 6.84, longitude: 79.93 } },
  };
  const provider = {
    _id: 'provider-profile',
    categoryIds: ['plumbing'],
    verificationStatus: 'APPROVED',
    location: { district: providerDistrict, coordinates: providerCoordinates },
  };
  let queriedPhotoUrl;
  const service = createUploadService({
    uploadDirectory: 'test-private-uploads',
    uploadRepository: {
      async findById(id) {
        return id === uploadId
          ? {
              _id: uploadId,
              ownerUserId: 'customer-user',
              purpose: 'REQUEST_PHOTO',
              contentType: 'image/jpeg',
              storageFilename: storedFilename,
            }
          : null;
      },
    },
    providerRepository: {
      async findByUserId(userId) {
        return userId === 'provider-user' ? provider : null;
      },
    },
    requestRepository: {
      async findByPhotoUrl(url) {
        queriedPhotoUrl = url;
        return url === photoUrl ? request : null;
      },
    },
  });
  return { service, getQueriedPhotoUrl: () => queriedPhotoUrl };
}

test('approved providers in the same district can view matching request photos', async () => {
  const { service, getQueriedPhotoUrl } = createService({ latitude: 7.29, longitude: 80.63 });
  const file = await service.getFile({ _id: 'provider-user', role: 'PROVIDER' }, uploadId);

  assert.equal(getQueriedPhotoUrl(), photoUrl);
  assert.equal(file.path, path.join(path.resolve('test-private-uploads'), storedFilename));
  assert.equal(file.contentType, 'image/jpeg');
  assert.equal(file.isPrivate, true);
});

test('providers in another district cannot view private request photos', async () => {
  const { service } = createService({ latitude: 7.29, longitude: 80.63 }, 'Kandy');

  await assert.rejects(
    service.getFile({ _id: 'provider-user', role: 'PROVIDER' }, uploadId),
    (error) => error.status === 403,
  );
});
