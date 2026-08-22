export default class IFCModel {

        constructor(
                api,
                modelID,
        ) {

                this.api = api

                this.modelID = modelID
        }

        getID() {

                return this.modelID
        }

        getAllLines() {

                return this.api.GetAllLines(
                        this.modelID,
                )
        }

        getLine(
                expressID,
        ) {

                return this.api.GetLine(
                        this.modelID,
                        expressID,
                )
        }

        getProperties(
                        expressID,
                ) {

                        return this.api.GetLine(
                                this.modelID,
                                expressID,
                                true,
        )
}

        close() {

                this.api.CloseModel(
                        this.modelID,
                )
        }
}
