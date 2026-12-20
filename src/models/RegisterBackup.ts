import mongoose from 'mongoose';

// Previously saved BackupInventory documents stay in their original collection.
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  createdAt: { type: Date, default: Date.now, immutable: true },
  archive: { type: String, required: true, immutable: true },
});
schema.index({ owner: 1, _id: -1 });
const createModel = () => mongoose.model('RegisterBackup', schema);
export default (mongoose.models.RegisterBackup as ReturnType<typeof createModel>) || createModel();
