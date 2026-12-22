namespace Vyracare.Api.Client.Features.Patients.Shared.Domain;

/// <summary>
/// Respostas opcionais da ficha complementar de contraindicações.
/// Valores nulos representam fichas antigas ou ainda não respondidas.
/// </summary>
public sealed record PatientContraindications(
    bool? CosmeticsOrBotanicalAllergy,
    bool? SensitiveSkin,
    bool? FacialSkinSensitizedOrWounded,
    bool? UsesAcidsOrDermatologicalTreatments,
    bool? HasPacemakerOrImplantedDevice,
    bool? HasEpilepsyConvulsionsOrHeartProblems,
    bool? HasMetalImplantsInTreatmentArea,
    bool? HasPhotosensitivityOrLightTriggeredEpilepsy,
    bool? UsesPhotosensitizingMedication,
    bool? HasEyeConditionRequiringLightCare,
    bool? HasRosaceaDermatitisPsoriasisOrActiveHerpes,
    bool? HadRecentPeelingLaserOrFacialProcedure,
    bool? IsPregnantOrPossiblyPregnant,
    string? Details);
