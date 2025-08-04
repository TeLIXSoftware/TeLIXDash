declare module 'ibtparse' {
    export class IbtParser {
        constructor(data: string | Buffer);
        parse(): {
            getSessionInfo(): any;
            getVarValue(): any;
        };
    }
} 