const mongoose = require('mongoose');

const aiConversationSchema = new mongoose.Schema({
	user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
	conversationId: { type: String, required: true, index: true },
	role: { type: String, enum: ['user', 'assistant'], default: 'user' },
	userMessage: { type: String, required: false, trim: true },
	aiResponse: { type: String, required: false },
	content: { type: String, required: true },
	hasFile: { type: Boolean, default: false },
	tokenUsage: {
		promptTokens: { type: Number, default: 0 },
		completionTokens: { type: Number, default: 0 },
		totalTokens: { type: Number, default: 0 }
	},
	model: { type: String, index: true }, // The LLM model used
	latencyMs: { type: Number }, // Performance monitoring
	context: [{
		role: { type: String, enum: ['user', 'assistant'], required: true },
		content: { type: String, required: true }
	}],
	createdAt: { type: Date, default: Date.now }
}, {
	toJSON: {
		virtuals: true,
		transform: function (doc, ret) {
			delete ret.__v;
			return ret;
		}
	}
});

aiConversationSchema.index({ conversationId: 1, createdAt: -1 });
aiConversationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('AIConversation', aiConversationSchema);


