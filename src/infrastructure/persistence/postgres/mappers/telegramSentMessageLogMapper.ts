export interface TelegramSentMessageLogInput {
    chatId: number;
    messageText: string;
}

export interface TgMsgCreateRow {
    chat_id: number;
    dict_prompt_id: number | null;
    created_at: string;
    msg: string;
}

export const telegramSentMessageLogMapper = {
    toCreateRow,
};

export function toCreateRow(input: TelegramSentMessageLogInput, createdAt: string): TgMsgCreateRow {
    return {
        chat_id: input.chatId,
        dict_prompt_id: null,
        created_at: createdAt,
        msg: input.messageText,
    };
}
