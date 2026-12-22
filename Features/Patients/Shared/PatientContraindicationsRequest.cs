namespace Vyracare.Api.Client.Features.Patients.Shared;

/// <summary>
/// Respostas opcionais da ficha complementar de contraindicações.
/// Null preserva respostas antigas ou ainda não registradas.
/// </summary>
public sealed record PatientContraindicationsRequest(
    bool? CosmeticsOrBotanicalAllergy,
    bool? SkinSensitivity,
    bool? SensitizedFacialSkinOrWounds,
    bool? UsesAcidsOrDermatologicTreatment,
    bool? PacemakerOrImplantedDevice,
    bool? EpilepsySeizuresOrCardiacIssue,
    bool? MetalImplantsInTreatmentArea,
    bool? PhotosensitivityOrLightTriggeredEpilepsy,
    bool? UsesPhotosensitizingMedication,
    bool? OcularConditionRequiringLightPrecautions,
    bool? ActiveDermatologicCondition,
    bool? RecentFacialProcedure,
    bool? PregnantOrPossiblePregnancy,
    string? Details
);
